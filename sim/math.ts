// Identical order of elementary IEEE-754 operations on all runtimes.
// Reduce to [-pi/2, pi/2] before evaluating the sine series through x^17.
const pi = Math.PI,
  half = pi / 2;
export function sin(x: number) {
  x -= Math.round(x / (2 * pi)) * (2 * pi);
  x = x > half ? pi - x : x < -half ? -pi - x : x;
  const q = x * x;
  return (
    x *
    (1 -
      q *
        (1 / 6 -
          q *
            (1 / 120 -
              q *
                (1 / 5040 -
                  q *
                    (1 / 362880 -
                      q *
                        (1 / 39916800 -
                          q *
                            (1 / 6227020800 -
                              q *
                                (1 / 1307674368000 - q / 355687428096000))))))))
  );
}
export const cos = (x: number) => sin(x + half);
export function atan(value: number) {
  const sign = value < 0 ? -1 : 1;
  const z = Math.abs(value),
    x = z > 1 ? 1 / z : z;
  const shift = x > 0.414213562373095;
  const a = shift ? (x - 1) / (x + 1) : x,
    q = a * a;
  let sum = 1 / 35;
  for (let i = 33; i >= 1; i -= 2) sum = 1 / i - q * sum;
  const result = a * sum + (shift ? pi / 4 : 0);
  return sign * (z > 1 ? half - result : result);
}
export const atan2 = (y: number, x: number) =>
  x === 0
    ? Math.sign(y) * half
    : atan(y / x) + (x < 0 ? (y < 0 ? -pi : pi) : 0);
export const hypot = (x: number, y: number) => Math.sqrt(x * x + y * y);
