# set Pause On Run

Set whether the program pauses while a motor moves for a given distance or duration.

```sig
motors.largeA.setPauseOnRun(false)
```

By default, when you run a motor or motor pair for a specified duration or rotation distance (using ``||motors:run||``, ``||motors:ramp||``, ``||motors:tank||``, or ``||motors:steer||``), the program waits until that movement finishes before continuing to the next block.

If you set pause on run to `false`, the program continues immediately after starting the motor movement. This lets you start multiple motors at the same time or run other code while the motor is moving. You can use ``||motors:pause until ready||`` later if you want to wait until the motor finishes.

Pause on run is **ON** (`true`) by default when your program starts.

## Parameters

* **brake**: a [boolean](/types/boolean) value: `true` to pause the program until the movement finishes, or `false` to continue program execution immediately.

## Example

Start motor **A** and motor **B** at the same time for `2` rotations without pausing, then wait until both motors have finished moving.

```blocks
motors.largeA.setPauseOnRun(false)
motors.largeB.setPauseOnRun(false)
motors.largeA.run(50, 2, MoveUnit.Rotations)
motors.largeB.run(-50, 2, MoveUnit.Rotations)
motors.largeA.pauseUntilReady()
motors.largeB.pauseUntilReady()
```

## See also

[pause until ready](/reference/motors/motor/pause-until-ready), [run](/reference/motors/motor/run), [set brake](/reference/motors/motor/set-brake)
