# on message received

Run code when a specified broadcast message is sent within the program.

```sig
broadcast.onMessageReceived(0, function () {
	
})
```

Register one or more handlers for a named message. Whenever ``||broadcast:send||`` or ``||broadcast:send and pause||`` raises that message, the registered code runs. After `body` finishes, the handler automatically signals completion so any caller waiting in ``||broadcast:send and pause||`` can continue.

## Parameters

* **message**: the message ID to listen for (a [number](/types/number), typically selected from the **Messages** enum dropdown in blocks).
* **body**: the code to run when the message is received.

## Example

Flash the status light and play a tone whenever the `Alert` message is sent by pressing the Enter button.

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

## See also

[send message](/reference/broadcast/send-message),
[send message and pause](/reference/broadcast/send-message-and-pause),
[Broadcast](/reference/broadcast)

```package
broadcast
```
