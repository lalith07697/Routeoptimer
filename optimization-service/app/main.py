from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import math

app = FastAPI(title="Route Optimization Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class Point(BaseModel):
    id: str
    lat: float
    lng: float
    label: Optional[str] = None

class OptimizeRequest(BaseModel):
    depot: Point
    stops: List[Point]
    num_vehicles: int = 1

class OptimizeResponse(BaseModel):
    success: bool
    data: dict

def haversine(a: Point, b: Point) -> float:
    """Calculate haversine distance between two points in km."""
    R = 6371
    lat1, lat2 = math.radians(a.lat), math.radians(b.lat)
    dlat = lat2 - lat1
    dlng = math.radians(b.lng - a.lng)
    h = math.sin(dlat/2)**2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlng/2)**2
    return R * 2 * math.atan2(math.sqrt(h), math.sqrt(1-h))

def nearest_neighbor(depot: Point, stops: List[Point]) -> List[Point]:
    """Nearest neighbor heuristic."""
    unvisited = stops.copy()
    route = []
    current = depot
    while unvisited:
        nearest = min(unvisited, key=lambda p: haversine(current, p))
        route.append(nearest)
        current = nearest
        unvisited.remove(nearest)
    return route

def two_opt(route: List[Point]) -> List[Point]:
    """2-opt improvement."""
    best = route.copy()
    improved = True
    while improved:
        improved = False
        for i in range(len(best) - 1):
            for j in range(i + 1, len(best)):
                new_route = best[:i] + list(reversed(best[i:j+1])) + best[j+1:]
                old_dist = haversine(best[i], best[(i+1) % len(best)]) + haversine(best[j], best[(j+1) % len(best)])
                new_dist = haversine(new_route[i], new_route[(i+1) % len(new_route)]) + haversine(new_route[j], new_route[(j+1) % len(new_route)])
                if new_dist < old_dist:
                    best = new_route
                    improved = True
    return best

def optimize_with_ortools(depot: Point, stops: List[Point], num_vehicles: int) -> List[str]:
    """OR-Tools VRP solver."""
    try:
        from ortools.constraint_solver import routing_enums_pb2
        from ortools.constraint_solver import pywraprouting

        all_points = [depot] + stops
        n = len(all_points)

        # Distance matrix (in meters * 100 for integer arithmetic)
        dist_matrix = []
        for i in range(n):
            row = []
            for j in range(n):
                row.append(int(haversine(all_points[i], all_points[j]) * 1000))
            dist_matrix.append(row)

        manager = pywraprouting.RoutingIndexManager(n, num_vehicles, 0)
        routing = pywraprouting.RoutingModel(manager)

        def distance_callback(from_idx, to_idx):
            return dist_matrix[manager.IndexToNode(from_idx)][manager.IndexToNode(to_idx)]

        transit_callback_index = routing.RegisterTransitCallback(distance_callback)
        routing.SetArcCostEvaluatorOfAllVehicles(transit_callback_index)

        search_params = pywraprouting.DefaultRoutingSearchParameters()
        search_params.first_solution_strategy = routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
        search_params.local_search_metaheuristic = routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
        search_params.time_limit.seconds = 5

        solution = routing.SolveWithParameters(search_params)

        if solution:
            sequence = []
            index = routing.Start(0)
            while not routing.IsEnd(index):
                node = manager.IndexToNode(index)
                if node != 0:  # Skip depot
                    sequence.append(stops[node - 1].id)
                index = solution.Value(routing.NextVar(index))
            return sequence
        else:
            # Fallback
            return [s.id for s in nearest_neighbor(depot, stops)]

    except ImportError:
        # OR-Tools not available, use heuristic
        route = two_opt(nearest_neighbor(depot, stops))
        return [s.id for s in route]

@app.get("/health")
def health():
    return {"status": "ok", "service": "route-optimization"}

@app.post("/optimize", response_model=OptimizeResponse)
def optimize(req: OptimizeRequest):
    """
    Optimize delivery route using OR-Tools VRP.
    Falls back to Nearest Neighbor + 2-opt if OR-Tools unavailable.
    """
    if not req.stops:
        return OptimizeResponse(success=False, data={"error": "No stops provided"})

    sequence_ids = optimize_with_ortools(req.depot, req.stops, req.num_vehicles)

    # Calculate total distance
    all_points = {p.id: p for p in req.stops}
    total_distance = 0.0
    current = req.depot
    for stop_id in sequence_ids:
        if stop_id in all_points:
            total_distance += haversine(current, all_points[stop_id])
            current = all_points[stop_id]

    return OptimizeResponse(
        success=True,
        data={
            "sequence": sequence_ids,
            "totalDistanceKm": round(total_distance, 2),
            "estimatedDurationMin": int(total_distance * 3),  # ~3 min/km
            "algorithm": "OR-Tools VRP" if _check_ortools() else "Nearest Neighbor + 2-opt"
        }
    )

def _check_ortools() -> bool:
    try:
        from ortools.constraint_solver import pywraprouting
        return True
    except ImportError:
        return False
