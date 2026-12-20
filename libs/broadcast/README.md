# Broadcast

Internal message broadcasting extension for LEGO® MINDSTORMS® EV3 (`pxt-ev3`).

Use Broadcast to coordinate different parts of a single program running on the EV3 brick with named messages — either asynchronously (fire-and-forget) or synchronously (waiting for a handler to finish).

> **Note:** Broadcast sends internal control events **within one program** on the EV3 brick. It does not transmit messages over Bluetooth, USB, or between multiple bricks.

## Blocks

* **on `message` received** (`broadcast.onMessageReceived(message, body)`): registers code to run when the specified message is sent.
* **send `message`** (`broadcast.sendMessage(message)`): sends a message immediately and continues without waiting for handlers to finish.
* **send `message` and pause** (`broadcast.sendMessageAndPause(message)`): sends a message and pauses the current thread until a registered handler finishes.

In the Blocks editor, message names are managed in a dynamic `Messages` enum dropdown (`message1` by default, or add custom names such as `Move`, `Turn`, or `Done`).

## Examples

### Non-blocking message (`send`)

Pressing the Enter button plays a beep and updates the screen concurrently while the button handler returns immediately.

```blocks
enum Messages {
    Alert
}

broadcast.onMessageReceived(Messages.Alert, function () {
    brick.setStatusLight(StatusLight.OrangePulse)
    music.playTone(Note.C, music.beat(BeatFraction.Half))
    brick.setStatusLight(StatusLight.Green)
})

brick.buttonEnter.onEvent(ButtonEvent.Pressed, function () {
    broadcast.sendMessage(Messages.Alert)
})
```

### Sequential step coordination (`send ... and pause`)

Run a sequence of actions one after another by waiting for each message handler to finish before starting the next.

```blocks
enum Messages {
    Step1,
    Step2
}

broadcast.onMessageReceived(Messages.Step1, function () {
    brick.showString("Running step 1", 1)
    pause(1000)
})

broadcast.onMessageReceived(Messages.Step2, function () {
    brick.showString("Running step 2", 2)
    pause(1000)
})

broadcast.sendMessageAndPause(Messages.Step1)
broadcast.sendMessageAndPause(Messages.Step2)
brick.showString("All done", 3)
```

## Notes and limitations

* **ID normalization:** message IDs are normalized with `((id + 1) | 0) & 0xffff` before raising control events, so only the lower 16 bits are used and normal IDs avoid colliding with the wildcard event value `0`.
* **No handler registered:** `sendMessageAndPause` waits indefinitely if no `onMessageReceived` handler is registered for that message.
* **Multiple handlers:** when more than one handler listens for the same message, `sendMessageAndPause` resumes as soon as the **first** handler finishes (it does not wait for all of them).
* **Self-deadlock risk:** calling `sendMessageAndPause` inside a handler for the same message can block that handler forever unless another handler completes.
* **Message ID collisions:** in Blocks, `Messages` uses hashed enum values (`enumIsHash=1`). In TypeScript, avoid passing values whose lower 16 bits are `0xffff` (which wrap to `0`, the wildcard event value).
