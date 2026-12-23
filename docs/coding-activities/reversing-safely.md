# Reversing Safely

Design features for a car that will improve safety as it reverses.

**Duration:** 45–90 min. · **Level:** Intermediate · **Grades:** 6–8 (ages 11–14)

[![Car gearshift in reverse — click to watch Connect video](/static/lessons/coding-activities/reversing-safely/gear-reverse-car.jpg)](https://legoeducation.23video.com/v.ihtml/player.html?token=25617f1f4975ab6f4d0113bd495a23d1&source=embed&photo%5fid=19282070)

## Connect *(5 min.)*

Click the image above (or open the [Connect video](https://legoeducation.23video.com/v.ihtml/player.html?token=25617f1f4975ab6f4d0113bd495a23d1&source=embed&photo%5fid=19282070)) to watch the intro video.

**Think about:**

* What are the dangers of reversing a car or other motorized vehicle?
* What are your area’s regional statistics concerning accidents with reversing vehicles?
* How can a vehicle reverse more safely?
* What happens on the outside of vehicles when they are reversing to let pedestrians and other drivers know what they are doing?

## Construct *(15–30 min.)*

### Build

Construct the Robot Educator Driving Base model, and then add the Touch Sensor to simulate forward and reverse gears or a rear bumper.

[![EV3 Robot Driving Base](/static/lessons/coding-activities/autonomous-parking/ev3-robot-driving-base.jpg)](https://assets.education.lego.com/v3/assets/blt293eea581807678a/blt951b6546a40a3a6e/5ebea74a6b79b57b4bea0b82/ev3-rem-driving-base.pdf?locale=en-us)

[![Touch Sensor Driving Base](/static/lessons/make-it-smarter/ev3-parts-touch-sensor.jpg)](https://assets.education.lego.com/v3/assets/blt293eea581807678a/blt90339126a4318f05/5ebea6e74f8f8f50c7a8b1da/ev3-touch-sensor-driving-base.pdf?locale=en-us)

### ~hint

If clicking the above images doesn't open the instructions, right-click on the image and choose "Save link as..." to download the PDF (first image: EV3 Base Model; second image: Touch Sensor Driving Base).

### ~

### Check

Before you program, check:

* Are the wires correctly connected from the motors to ports ``B`` and ``C``?
* Are the wheels correctly installed?
* Are the wheels rotating freely?
* Are the wires correctly connected from the Touch Sensor to port ``1``?

### Program

Program your robot to simulate a vehicle reversing safely, including the use of light indicators (`Brick Status Light`). Use the Touch Sensor as a bumper or “brake” to trigger reversing.

**Think about:**

* Which block runs motors ``B`` and ``C`` together?
* How do you wait until the Touch Sensor is bumped?
* Which block activates the amber/orange lights on the @boardname@?

### ~hint

Consider using these blocks in your solution:

```block
motors.largeBC.run(50)
sensors.touch1.pauseUntil(ButtonEvent.Bumped)
motors.largeBC.stop()
brick.setStatusLight(StatusLight.OrangeFlash)
```

### ~

### Sample Solution - Bump and Reverse

1. Drive forward in a straight line at the desired speed.
2. Wait for Touch Sensor ``1`` (simulating changing to reverse gear) to be bumped.
3. Stop the motors and wait for `1` second.
4. Activate the “reverse lights” (amber/orange lights on the EV3 Brick).
5. Reverse the direction of travel for `2` seconds, then turn off the status light.

```blocks
brick.setStatusLight(StatusLight.Off)
motors.largeBC.run(50)
sensors.touch1.pauseUntil(ButtonEvent.Bumped)
motors.largeBC.stop()
pause(1000)
brick.setStatusLight(StatusLight.OrangeFlash)
motors.largeBC.run(-50, 2, MoveUnit.Seconds)
brick.setStatusLight(StatusLight.Off)
```

### Download and test

Click **Download** and follow the instructions to get your code onto your EV3 Brick. Test how the robot stops when Touch Sensor ``1`` is bumped, turns on the warning lights, and reverses.

## Contemplate *(35 min.)*

Build on your previous program so that it simulates forward and reverse gears:

* Use Touch Sensor ``1`` as a bumper to stop the robot.
* Use the Brick Buttons (such as the `down` button) to shift into reverse gear.
* Have the robot indicate its actions.

### Sample Solution - Bump, Wait for Reverse Gear

1. Drive forward in a straight line at the desired speed.
2. Wait for Touch Sensor ``1`` to be bumped, then stop the motors.
3. Wait for the `down` Brick Button (simulating shifting into reverse gear) to be pressed.
4. Activate the amber/orange “reverse lights” on the EV3 Brick and reverse for `2` seconds.

```blocks
brick.setStatusLight(StatusLight.Off)
motors.largeBC.run(50)
sensors.touch1.pauseUntil(ButtonEvent.Bumped)
motors.largeBC.stop()
brick.buttonDown.pauseUntil(ButtonEvent.Pressed)
brick.setStatusLight(StatusLight.OrangeFlash)
motors.largeBC.run(-50, 2, MoveUnit.Seconds)
brick.setStatusLight(StatusLight.Off)
```

### Differentiation

Use the EV3 Brick screen as a dashboard indicator showing arrows for the direction of travel (`forward`, `stop`, `backward`). Try integrating additional signals as well:

* **Turn signals:** Blinking amber lights when pressing the `left` or `right` Brick Buttons
* **Horn:** Sound a horn effect when pressing the `enter` Brick Button

### Sample Solution - Bump, Wait for Reverse Gear with Indicators

```blocks
let leftSignal = false
let rightSignal = false
brick.buttonLeft.onEvent(ButtonEvent.Bumped, function () {
    leftSignal = !(leftSignal)
    rightSignal = false
})
brick.buttonRight.onEvent(ButtonEvent.Bumped, function () {
    rightSignal = !(rightSignal)
    leftSignal = false
})
brick.buttonEnter.onEvent(ButtonEvent.Pressed, function () {
    music.playSoundEffect(sounds.mechanicalHorn2)
})
forever(function () {
    if (leftSignal || rightSignal) {
        brick.setStatusLight(StatusLight.Orange)
        pause(500)
        brick.setStatusLight(StatusLight.Off)
        pause(500)
    }
})
brick.setStatusLight(StatusLight.Off)
brick.showImage(images.informationForward)
motors.largeBC.run(50)
sensors.touch1.pauseUntil(ButtonEvent.Bumped)
motors.largeBC.stop()
brick.showImage(images.informationStop1)
brick.buttonDown.pauseUntil(ButtonEvent.Pressed)
brick.setStatusLight(StatusLight.OrangeFlash)
brick.showImage(images.informationBackward)
motors.largeBC.run(-50, 2, MoveUnit.Seconds)
brick.setStatusLight(StatusLight.Off)
brick.clearScreen()
```

### Share

**Think about:**

* How does adding both external warning lights and dashboard screen indicators make reversing safer?
* Compare your solution with your classmates' programs — how else could forward and reverse gears or turn signals be controlled?

## Continue *(45 min.)*

* Click on the **JavaScript** tab and experiment with changing motor speeds, wait times, and dashboard images.
* Try replacing the Brick Button gear shift with a loop that checks Touch Sensor ``1``, a second Touch Sensor on port ``2``, or the Ultrasonic Sensor on port ``4``.
* Document your design with a presentation, video, or commented code showing how your safety features work.

## Source

Adapted from the LEGO® Education MINDSTORMS® EV3 lesson [Reversing Safely](https://education.lego.com/en-us/lessons/mindstorms-ev3/reversing-safely/).
