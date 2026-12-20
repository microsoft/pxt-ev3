# send message and pause

Send a broadcast message and pause the current code until a handler finishes running.

```sig
broadcast.sendMessageAndPause(0)
```

This block raises the internal broadcast event for the given message and then waits until an ``||broadcast:on received||`` handler for that message finishes executing.

### ~ hint

#### Important behavior

* If **no** handler is registered for the message, this block pauses **indefinitely**.
* If **multiple** handlers are registered for the same message, execution resumes as soon as the **first** handler finishes.
* Avoid calling ``||broadcast:send and pause||`` with the same message inside its own handler, as that can cause a deadlock.

### ~

## Parameters

* **message**: the message ID to send (a [number](/types/number), typically selected from the **Messages** enum dropdown in blocks).

## Example

Run two steps strictly in sequence, waiting for `Move` to finish before running `Beep`.

```blocks
enum Messages {
    Move,
    Beep
}

broadcast.onMessageReceived(Messages.Move, function () {
    motors.largeB.run(50, 1, MoveUnit.Rotations)
})

broadcast.onMessageReceived(Messages.Beep, function () {
    music.playTone(Note.C, music.beat(BeatFraction.Half))
})

broadcast.sendMessageAndPause(Messages.Move)
broadcast.sendMessageAndPause(Messages.Beep)
```

## See also

[on message received](/reference/broadcast/on-message-received),
[send message](/reference/broadcast/send-message),
[Broadcast](/reference/broadcast)

```package
broadcast
```
