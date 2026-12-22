# motor

Get the left or right single motor from a synchronized motor pair.

```sig
motors.largeBC.motor(MotorPairSide.Left)
```

Use **motor** when you work with a motor pair (or a variable holding one) and need to access just one of its motors — for example, to read the encoder angle or speed, clear its counter, run it independently, or configure its properties.

Each built-in motor pair maps its **left** and **right** sides to the following individual motors:

| Motor pair | Left (`MotorPairSide.Left`) | Right (`MotorPairSide.Right`) |
| --- | --- | --- |
| `motors.largeBC` | `motors.largeB` | `motors.largeC` |
| `motors.largeAD` | `motors.largeA` | `motors.largeD` |
| `motors.largeAB` | `motors.largeA` | `motors.largeB` |
| `motors.largeCD` | `motors.largeC` | `motors.largeD` |

The returned object is the exact same `Motor` instance as the individual motor (for example, `motors.largeBC.motor(MotorPairSide.Left)` is `motors.largeB`), so settings such as [brake](/reference/motors/motor/set-brake), [inverted](/reference/motors/motor/set-inverted), and [regulated](/reference/motors/motor/set-regulated) are shared between them.

## ~hint

Each motor pair and each individual motor stores its own independent set of settings: [setBrake](/reference/motors/motor/set-brake), [setBrakeSettleTime](/reference/motors/motor/set-brake-settle-time), [setInverted](/reference/motors/motor/set-inverted), [setRegulated](/reference/motors/motor/set-regulated), [setRunPhase](/reference/motors/motor/set-run-phase), and `setPauseOnRun`.

Changing these settings on the motor pair affects only the pair's own operations (`tank`, `steer`, `run`, `ramp`, `stop`), not the individual motor returned by **motor** — and vice versa. Hardware state (encoder counters and commands sent to the port) is shared because it refers to the same physical motor.

## ~

## Parameters

* **side**: the side of the motor pair to select. Use `MotorPairSide.Left` for the first motor or `MotorPairSide.Right` for the second motor.

## Returns

* a `Motor` instance representing the selected motor from the pair. You can plug it into any single-motor or universal motor block such as [angle](/reference/motors/motor/angle), [speed](/reference/motors/motor/speed), [clear counts](/reference/motors/motor/clear-counts), [run](/reference/motors/motor/run), [stop](/reference/motors/motor/stop), or [reset](/reference/motors/motor/reset).

## Examples

### Read the encoder angle of one motor

Store the **B+C** motor pair in a `chassisMotors` variable, reset it, drive forward for 2 seconds at 50% speed, stop, and show the left motor's encoder angle on the brick screen. To switch to another pair of ports later, you only need to change `chassisMotors` in one place.

```blocks
let chassisMotors = motors.largeBC
chassisMotors.reset()
chassisMotors.tank(50, 50, 2, MoveUnit.Seconds)
chassisMotors.stop()
let leftAngle = chassisMotors.motor(MotorPairSide.Left).angle()
brick.showValue("left angle", leftAngle, 1)
```

### Reset and monitor the right motor encoder

Clear the right motor's encoder counter using `chassisMotors`, drive forward, and continuously display the right motor's rotation angle.

```blocks
let chassisMotors = motors.largeBC
chassisMotors.motor(MotorPairSide.Right).clearCounts()
chassisMotors.tank(40, 40)
forever(function () {
    brick.showValue("right angle", chassisMotors.motor(MotorPairSide.Right).angle(), 1)
    pause(100)
})
```

## See also

[tank](/reference/motors/synced/tank), [steer](/reference/motors/synced/steer), [angle](/reference/motors/motor/angle), [speed](/reference/motors/motor/speed), [clear counts](/reference/motors/motor/clear-counts)
