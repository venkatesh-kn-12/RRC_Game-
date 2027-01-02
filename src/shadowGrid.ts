import { Object3D, Vector3 } from "three";

// Match the orthographic light camera's pixel grid, including the shorter
// vertical axis of the sunset maps. Leave depth free to follow the car.
export function shadowGrid(toLight: Vector3) {
  const forward = toLight.clone().normalize();
  const right = new Vector3().crossVectors(Object3D.DEFAULT_UP, forward).normalize();
  const up = new Vector3().crossVectors(forward, right);
  function align(centre: Vector3, axis: Vector3, step: number) {
    const coordinate = centre.dot(axis);
    centre.addScaledVector(axis, Math.round(coordinate / step) * step - coordinate);
  }
  return (centre: Vector3, width: number, height: number, pixels: number) => {
    align(centre, right, width / pixels);
    align(centre, up, height / pixels);
    return centre;
  };
}
