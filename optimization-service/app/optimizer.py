from __future__ import annotations

from heapq import heappop, heappush
from math import atan2, cos, radians, sin, sqrt

from app.models import Coordinate, DeliveryLocation, OptimizedStop


def haversine_km(a: Coordinate, b: Coordinate) -> float:
    radius_km = 6371.0
    d_lat = radians(b.latitude - a.latitude)
    d_lon = radians(b.longitude - a.longitude)
    lat_1 = radians(a.latitude)
    lat_2 = radians(b.latitude)
    h = sin(d_lat / 2) ** 2 + cos(lat_1) * cos(lat_2) * sin(d_lon / 2) ** 2
    return radius_km * 2 * atan2(sqrt(h), sqrt(1 - h))


def build_distance_matrix(start: Coordinate, stops: list[DeliveryLocation]) -> list[list[float]]:
    nodes: list[Coordinate] = [start, *stops]
    return [[0 if i == j else haversine_km(a, b) for j, b in enumerate(nodes)] for i, a in enumerate(nodes)]


def dijkstra_shortest_paths(matrix: list[list[float]], source: int) -> list[float]:
    """Run Dijkstra on the complete delivery graph.

    Real road-network routing would use OSM road edges. For this MVP we build a
    complete graph from geocoded stops and use Dijkstra to keep the shortest-path
    step explicit and replaceable when road-edge data is introduced.
    """
    distances = [float("inf")] * len(matrix)
    distances[source] = 0
    queue: list[tuple[float, int]] = [(0, source)]

    while queue:
        current_distance, node = heappop(queue)
        if current_distance > distances[node]:
            continue
        for neighbor, weight in enumerate(matrix[node]):
            if neighbor == node:
                continue
            new_distance = current_distance + weight
            if new_distance < distances[neighbor]:
                distances[neighbor] = new_distance
                heappush(queue, (new_distance, neighbor))

    return distances


def nearest_neighbor_order(matrix: list[list[float]]) -> list[int]:
    remaining = set(range(1, len(matrix)))
    current = 0
    order: list[int] = []

    while remaining:
        shortest = dijkstra_shortest_paths(matrix, current)
        next_node = min(remaining, key=lambda node: shortest[node])
        order.append(next_node)
        remaining.remove(next_node)
        current = next_node

    return order


def two_opt(order: list[int], matrix: list[list[float]]) -> list[int]:
    """Improve the rider sequence by reversing segments that reduce path length."""
    if len(order) < 4:
        return order

    best = order[:]
    improved = True
    while improved:
        improved = False
        for i in range(len(best) - 2):
            for j in range(i + 2, len(best)):
                candidate = best[:i] + list(reversed(best[i:j])) + best[j:]
                if route_distance(candidate, matrix) + 0.001 < route_distance(best, matrix):
                    best = candidate
                    improved = True
    return best


def route_distance(order: list[int], matrix: list[list[float]]) -> float:
    total = 0.0
    current = 0
    for node in order:
        total += matrix[current][node]
        current = node
    return total


def optimize_route(start: Coordinate, stops: list[DeliveryLocation]) -> tuple[list[OptimizedStop], float, int, list[Coordinate]]:
    if not stops:
        return [], 0.0, 0, [start]

    matrix = build_distance_matrix(start, stops)
    order = two_opt(nearest_neighbor_order(matrix), matrix)

    optimized: list[OptimizedStop] = []
    total = 0.0
    current = 0

    for node in order:
        stop = stops[node - 1]
        leg = matrix[current][node]
        total += leg
        optimized.append(
            OptimizedStop(
                id=stop.id,
                customerName=stop.customerName,
                address=stop.address,
                latitude=stop.latitude,
                longitude=stop.longitude,
                distanceFromPrevious=round(leg, 2),
            )
        )
        current = node

    average_city_speed_kmh = 28
    service_minutes_per_stop = 4
    estimated_time = round((total / average_city_speed_kmh) * 60 + service_minutes_per_stop * len(stops))
    path = [start, *[Coordinate(latitude=stop.latitude, longitude=stop.longitude) for stop in optimized]]
    return optimized, round(total, 2), estimated_time, path
