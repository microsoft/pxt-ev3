# pause Until Ready

Pause the program until the motor finishes its previous command.

```sig
motors.largeA.pauseUntilReady()
```

When a motor or motor pair is running a timed or distance-based command (for example, after calling ``||motors:set pause on run||`` with `false`), ``||motors:pause until ready||`` waits until the motor finishes moving and becomes ready for a new command.

You can optionally specify a maximum timeout in milliseconds so the program does not wait forever if the motor takes too long or gets stalled.

## Parameters

* **timeOut**: *(optional)* a [number](/types/number) specifying the maximum time to wait, in milliseconds.

## Example

Run motor **A** for `3` seconds without blocking, display a message on the screen while it moves, and then wait up to `5000` milliseconds until the motor is ready.

```blocks
motors.largeA.setPauseOnRun(false)
motors.largeA.run(50, 3, MoveUnit.Seconds)
brick.showString("Motor is moving...", 1)
motors.largeA.pauseUntilReady(5000)
brick.showString("Motor is ready!", 2)
```

## See also

[set pause on run](/reference/motors/motor/set-pause-on-run), [run](/reference/motors/motor/run), [stop](/reference/motors/motor/stop)
