# Roaming Vehicles

Design an autonomous car that is safe enough to drive on the streets.

**Duration:** 45–90 min. · **Level:** Advanced · **Grades:** 6–8 (ages 11–14)

![GPS navigator in a car](/static/lessons/coding-activities/roaming-vehicles/roaming-vehicles-gps.jpg)

## Connect *(5 min.)*

This lesson focuses on **arrays** and how you can use them to control the sequence of movements for your wheeled robot, just like turn-by-turn directions from a GPS device.

**Think about:**

* How do autonomous cars work?
* What would it take to ensure that autonomous cars are safe?
* What types of movements do autonomous cars need to perform?
* How could you program turn-by-turn directions into your robot to make it move around a course?

## Construct *(15–30 min.)*

### Build

Construct the Robot Educator Driving Base model.

[![EV3 Robot Driving Base](/static/lessons/coding-activities/autonomous-parking/ev3-robot-driving-base.jpg)](https://assets.education.lego.com/v3/assets/blt293eea581807678a/blte73f21ed45123cda/5ebeaa49857d582712bcd27f/ev3-rem-driving-base.pdf?locale=en-us)

### ~hint

If clicking the above image doesn't open the instructions, right-click on the image and choose "Save link as..." to download the PDF.

### ~

### Check

Before you program, check:

* Are the wires correctly connected from the motors to ports ``B`` and ``C``?
* Are the wheels correctly installed?
* Are the wheels rotating freely?

### Program

Program your robot to move according to a recorded button command on the EV3 Brick:

* `up` button bumped → move forward
* `down` button bumped → move backward
* `left` button bumped → turn left
* `right` button bumped → turn right

Divide your program into two parts: first record the command in a variable (`drive`), then wait `2` seconds and move the robot according to the stored command.

### ~hint

Consider using these blocks in your solution:

```block
let drive = 0
brick.buttonUp.onEvent(ButtonEvent.Bumped, function () {
    drive = 4
    music.playSoundEffectUntilDone(sounds.systemClick)
})
```

### ~

### Sample Solution - Recording One Action to Make the Robot Move

1. Create a variable `drive` initialized to `0`.
2. Wait for one of the `left` (`1`), `right` (`3`), `up` (`4`), or `down` (`5`) Brick Buttons to be bumped, play the click sound, and save the command number in `drive`.
3. Wait `2` seconds and play the Go sound.
4. Check `drive` and run the matching motor action, then play the Game Over sound.

```blocks
let drive = 0
brick.buttonLeft.onEvent(ButtonEvent.Bumped, function () {
    drive = 1
    music.playSoundEffectUntilDone(sounds.systemClick)
})
brick.buttonRight.onEvent(ButtonEvent.Bumped, function () {
    drive = 3
    music.playSoundEffectUntilDone(sounds.systemClick)
})
brick.buttonUp.onEvent(ButtonEvent.Bumped, function () {
    drive = 4
    music.playSoundEffectUntilDone(sounds.systemClick)
})
brick.buttonDown.onEvent(ButtonEvent.Bumped, function () {
    drive = 5
    music.playSoundEffectUntilDone(sounds.systemClick)
})
pauseUntil(() => drive != 0)
pause(2000)
music.playSoundEffectUntilDone(sounds.communicationGo)
if (drive == 1) {
    motors.largeC.run(50, 360, MoveUnit.Degrees)
} else if (drive == 3) {
    motors.largeB.run(50, 360, MoveUnit.Degrees)
} else if (drive == 4) {
    motors.largeBC.run(50, 2, MoveUnit.Rotations)
} else {
    motors.largeBC.run(-50, 2, MoveUnit.Rotations)
}
music.playSoundEffectUntilDone(sounds.communicationGameOver)
```

### Download and test

Click **Download** and follow the instructions to get your code onto your EV3 Brick. Press one of the direction buttons, wait 2 seconds, and verify your robot performs that movement.

## Contemplate *(35 min.)*

An **array** stores a sequence of values in order (like a one-row table with multiple columns). Improve your program by using a `drive` array to record **5** button commands in sequence and then play all 5 actions back in order.

### Sample Solution - Recording Five Actions in an Array

1. Create an empty number array `drive`.
2. Each time `left`, `right`, `up`, or `down` is bumped, append its command code to `drive` and play a click sound.
3. Wait until `drive` contains `5` items, pause `1` second, and loop over each command in `drive` to drive the course.

```blocks
let drive: number[] = []
brick.buttonLeft.onEvent(ButtonEvent.Bumped, function () {
    drive.push(1)
    music.playSoundEffectUntilDone(sounds.systemClick)
})
brick.buttonRight.onEvent(ButtonEvent.Bumped, function () {
    drive.push(3)
    music.playSoundEffectUntilDone(sounds.systemClick)
})
brick.buttonUp.onEvent(ButtonEvent.Bumped, function () {
    drive.push(4)
    music.playSoundEffectUntilDone(sounds.systemClick)
})
brick.buttonDown.onEvent(ButtonEvent.Bumped, function () {
    drive.push(5)
    music.playSoundEffectUntilDone(sounds.systemClick)
})
pauseUntil(() => drive.length >= 5)
pause(1000)
music.playSoundEffectUntilDone(sounds.communicationGo)
for (let d of drive) {
    if (d == 1) {
        motors.largeC.run(50, 360, MoveUnit.Degrees)
    } else if (d == 3) {
        motors.largeB.run(50, 360, MoveUnit.Degrees)
    } else if (d == 4) {
        motors.largeBC.run(50, 360, MoveUnit.Degrees)
    } else {
        motors.largeBC.run(-50, 360, MoveUnit.Degrees)
    }
}
music.playSoundEffectUntilDone(sounds.communicationGameOver)
```

### Differentiation

Allow any number of directions to be recorded until the user bumps the `enter` button to start the route, and move the replay loop into a reusable ``||functions:satNav||`` function that takes the array as a parameter.

### Sample Solution - SatNav Replay

```blocks
let drive: number[] = []
function satNav(commands: number[]) {
    for (let d of commands) {
        if (d == 1) {
            motors.largeC.run(50, 360, MoveUnit.Degrees)
        } else if (d == 3) {
            motors.largeB.run(50, 360, MoveUnit.Degrees)
        } else if (d == 4) {
            motors.largeBC.run(50, 360, MoveUnit.Degrees)
        } else {
            motors.largeBC.run(-50, 360, MoveUnit.Degrees)
        }
    }
}
brick.buttonLeft.onEvent(ButtonEvent.Bumped, function () {
    drive.push(1)
    music.playSoundEffectUntilDone(sounds.systemClick)
})
brick.buttonRight.onEvent(ButtonEvent.Bumped, function () {
    drive.push(3)
    music.playSoundEffectUntilDone(sounds.systemClick)
})
brick.buttonUp.onEvent(ButtonEvent.Bumped, function () {
    drive.push(4)
    music.playSoundEffectUntilDone(sounds.systemClick)
})
brick.buttonDown.onEvent(ButtonEvent.Bumped, function () {
    drive.push(5)
    music.playSoundEffectUntilDone(sounds.systemClick)
})
brick.buttonEnter.pauseUntil(ButtonEvent.Bumped)
pause(1000)
music.playSoundEffectUntilDone(sounds.communicationGo)
satNav(drive)
music.playSoundEffectUntilDone(sounds.communicationGameOver)
```

### Share

**Think about:**

* How could you improve your program or make a function with parameters even easier to reuse for navigating different courses?
* Can you think of an alternative way to program the robot to navigate around a room without pre-recording every turn?

## Continue *(45 min.)*

* Click on the **JavaScript** tab and experiment with changing turn angles (`360` degrees) and travel distances (`MoveUnit.Rotations` or `MoveUnit.Seconds`).
* Show the recorded steps on the EV3 Brick screen (`brick.showNumber`) as you enter each command.
* Document your autonomous route with a video or commented code.

## Source

Adapted from the LEGO® Education MINDSTORMS® EV3 lesson [Roaming Vehicles](https://education.lego.com/en-us/lessons/mindstorms-ev3/roaming-vehicles/).
