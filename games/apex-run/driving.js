// Preserve fine steering near centre without giving up full lock.
export function steeringAxis(value) {
  const amount = Math.min(1, Math.max(0, (Math.abs(value) - .12) / .88));
  return Math.sign(value) * amount * (.52 + .48 * amount);
}

export function driverInput(has, axis, gas, brake, auto) {
  const left = has("KeyA") || has("ArrowLeft"), right = has("KeyD") || has("ArrowRight");
  const steer = left || right ? Number(left) - Number(right) : -steeringAxis(axis);
  const braking = has("KeyS") || has("ArrowDown") ? 1 : brake > .06 ? brake : 0;
  const throttle = braking ? 0 : has("KeyW") || has("ArrowUp") ? 1 : gas > .06 ? gas : Number(auto);
  return {left:steer>0, right:steer<0, steer, forward:throttle>0, reverse:braking>0,
    throttle, braking, handbrake:has("Space")};
}

// Sound only. Gear changes never interrupt the fixed-step torque curve.
const limits = [16, 28, 41, 54, 68, 89];
export function gearbox() {
  let gear = 0, shift = 0;
  return (speed, load, dt) => {
    if (speed < 2) { gear = 0; shift = 0; }
    shift = Math.max(0, shift - dt);
    if (!shift && gear < limits.length-1 && speed > limits[gear]) { gear++; shift = .16; }
    if (!shift && gear && speed < limits[gear-1]*.83) { gear--; shift = .12; }
    const rpm = Math.min(1, speed/limits[gear]);
    return { gear:gear+1, rpm, hz:46 + rpm*145 + load*12, gain:1-.52*Math.sin(shift/.16*Math.PI) };
  };
}
