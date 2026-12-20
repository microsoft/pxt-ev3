# send message

Send a broadcast message to activate matching handlers without waiting for them to finish.

```sig
broadcast.sendMessage(0)
```

This block raises the internal broadcast event for the given message and returns immediately. Any ``||broadcast:on received||`` handlers registered for that message run concurrently.

Use ``||broadcast:send and pause||`` instead if you want the current code to wait until a handler finishes.

## Parameters

* **message**: the message ID to send (a [number](/types/number), typically selected from the **Messages** enum dropdown in blocks).

## Example

Trigger a separate handler to update the screen when the Up button is pressed.

```blocks
enum Messages {
    Start
}

broadcast.onMessageReceived(Messages.Start, function () {
    brick.clearScreen()
    brick.showString("Started!", 1)
})

brick.buttonUp.onEvent(ButtonEvent.Pressed, function () {
    broadcast.sendMessage(Messages.Start)
})
```

## See also

[on message received](/reference/broadcast/on-message-received),
[send message and pause](/reference/broadcast/send-message-and-pause),
[Broadcast](/reference/broadcast)

```package
broadcast
```
