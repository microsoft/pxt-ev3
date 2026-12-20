# Broadcast

Send and receive named messages to coordinate different parts of a program running on the @boardname@ brick.

```cards
broadcast.onMessageReceived(0, function () {
	
})
broadcast.sendMessage(0)
broadcast.sendMessageAndPause(0)
```

### ~ reminder

#### Single-program scope

**Broadcast** sends internal events **within one program** on the @boardname@ brick. It does not send messages over Bluetooth, USB, or between separate bricks.

### ~

## How it works

The Broadcast extension is built on top of `control.onEvent`, `control.raiseEvent`, and `control.waitForEvent` using two dedicated internal event sources:

1. One event source notifies listeners when a message is sent.
2. A second event source notifies callers of ``||broadcast:send and pause||`` when a handler finishes running.

In the Blocks editor, message names are picked from the **Messages** dropdown (initialized with `message1`). You can add your own message names — such as `Move`, `Turn`, or `Reset` — directly from the dropdown menu.

## Notes and limits

* **Wait without a listener:** ``||broadcast:send and pause||`` waits indefinitely if no ``||broadcast:on received||`` handler is registered for that message.
* **Multiple listeners:** if several handlers listen for the same message, ``||broadcast:send and pause||`` resumes as soon as the **first** handler finishes.
* **Calling the same message from its handler:** avoid calling ``||broadcast:send and pause||`` for the same message inside its own handler, as it can pause that handler indefinitely.
* **Message ID range:** IDs are normalized with `((id + 1) | 0) & 0xffff` (lower 16 bits, shifted by `1` to avoid the wildcard value `0` for normal IDs). In TypeScript, avoid passing values whose lower 16 bits are `0xffff`, since those wrap to `0`.

## Example

Use ``||broadcast:send and pause||`` to run two named steps in order, one after the other.

```blocks
enum Messages {
    Step1,
    Step2
}

broadcast.onMessageReceived(Messages.Step1, function () {
    brick.showString("Step 1", 1)
    pause(1000)
})

broadcast.onMessageReceived(Messages.Step2, function () {
    brick.showString("Step 2", 2)
    pause(1000)
})

broadcast.sendMessageAndPause(Messages.Step1)
broadcast.sendMessageAndPause(Messages.Step2)
brick.showString("Done", 3)
```

## See also

[on message received](/reference/broadcast/on-message-received),
[send message](/reference/broadcast/send-message),
[send message and pause](/reference/broadcast/send-message-and-pause),
[on event](/reference/control/on-event),
[raise event](/reference/control/raise-event)

```package
broadcast
```
