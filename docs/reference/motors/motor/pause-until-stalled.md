# pause Until Stalled

Pause the program until the motor stops turning (stalls).

```sig
motors.largeA.pauseUntilStalled()
```

The block monitors the motor's rotation angle and pauses until the motor stops moving (for example, when a mechanical arm reaches a physical stop or an obstacle blocks the wheel).

You can optionally specify a maximum timeout in milliseconds so the program continues even if the motor does not stall within that time.

## Parameters

* **timeOut**: *(optional)* a [number](/types/number) specifying the maximum time to wait, in milliseconds.

## Example

Run motor **A** at `30%` speed until it stalls against a stop, then stop the motor and show a message on the screen.

```blocks
motors.largeA.run(30)
motors.largeA.pauseUntilStalled(5000)
motors.largeA.stop()
brick.showString("Motor stalled!", 1)
```

## See also

[pause until ready](/reference/motors/motor/pause-until-ready), [run](/reference/motors/motor/run), [stop](/reference/motors/motor/stop)
