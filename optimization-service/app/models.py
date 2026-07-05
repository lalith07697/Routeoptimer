from pydantic import BaseModel, Field


class Coordinate(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class DeliveryLocation(Coordinate):
    id: str
    customerName: str
    address: str


class OptimizeRequest(BaseModel):
    riderLocation: Coordinate
    deliveryLocations: list[DeliveryLocation]


class OptimizedStop(DeliveryLocation):
    distanceFromPrevious: float


class OptimizeResponse(BaseModel):
    optimizedOrder: list[OptimizedStop]
    totalDistance: float
    estimatedTime: int
    path: list[Coordinate]
