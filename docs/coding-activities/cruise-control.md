# Cruise Control

Design a cruise control program to assist drivers by making their driving experience less stressful.

**Duration:** 45–90 min. · **Level:** Advanced · **Grades:** 6–8 (ages 11–14)

![Cruise control buttons on a steering wheel](/static/lessons/coding-activities/cruise-control/cruise-control.jpg)

## Connect *(5 min.)*

**Think about:**

* What factors can make drivers feel stressed while driving?
* How can we help improve drivers’ safety during long drives?
* What do the plus (**+**) and minus (**-**) buttons mean on a steering wheel, and how can they adjust a car's speed?

During this lesson you will use **variables** to store and update a motor speed value while the program is running, simulating a car's cruise control buttons using Touch Sensors.

## Construct *(15–30 min.)*

### Build

Construct the Robot Educator [EV3 Base Model](https://assets.education.lego.com/v3/assets/blt293eea581807678a/bltebbc94a14e875bc6/5ebea9d25a704c3e9ae051be/ev3-rem-driving-base.pdf?locale=en-us), and attach two Touch Sensors (ports ``1`` and ``2``) to act as the accelerate (**+**) and decelerate (**-**) buttons.

[![Touch Sensor Driving Base](/static/lessons/coding-activities/cruise-control/ev3-robot-touch-sensor.jpg)](https://assets.education.lego.com/v3/assets/blt293eea581807678a/blt3ba29aaff0beb3bf/5ebea9795a704c3e9ae051ad/ev3-touch-sensor-driving-base.pdf?locale=en-us)

### ~hint

If clicking the above image doesn't open the instructions, right-click on the image and choose "Save link as..." to download the PDF.

### ~

### Check

Before you program, check:

* Are the wires correctly connected from the motors to ports ``B`` and ``C``?
* Are the wheels correctly installed?
* Are the wheels rotating freely?
* Are the wires correctly connected from the Touch Sensors to ports ``1`` and ``2``?

### Program

A **variable** stores data (such as a number) that can be read and overwritten while your program runs. Program your robot so that pressing Touch Sensor ``1`` increases its speed stored in a `speed` variable and runs motors ``B`` and ``C`` at that speed.

### ~hint

Consider using these blocks in your solution:

```block
let speed = 0
sensors.touch1.onEvent(ButtonEvent.Pressed, function () {
    if (speed < 100) {
        speed = speed + 10
    }
    motors.largeBC.run(speed)
})
```

### ~

### Sample Solution - Increase Speed with Variable

1. Create a variable called ``speed`` and initialize it to `0`.
2. When Touch Sensor ``1`` is pressed, if `speed < 100`, add `10` to `speed`.
3. Run motors ``B`` and ``C`` at `speed`.

```blocks
let speed = 0
sensors.touch1.onEvent(ButtonEvent.Pressed, function () {
    if (speed < 100) {
        speed = speed + 10
    }
    motors.largeBC.run(speed)
})
```

### Download and test

Click **Download** and follow the instructions to get your code onto your EV3 Brick. Press Touch Sensor ``1`` repeatedly and observe the robot accelerate.

## Contemplate *(35 min.)*

Extend your program so the driver can also **slow down** using Touch Sensor ``2`` (acting as the **-** cruise control button).

### Sample Solution - Increase and Decrease Speed with Variable

1. When Touch Sensor ``1`` is pressed, increase `speed` by `10` (up to `100`) and update motors ``B`` and ``C``.
2. When Touch Sensor ``2`` is pressed, decrease `speed` by `10` (down to `-100`) and update motors ``B`` and ``C``.

```blocks
let speed = 0
sensors.touch1.onEvent(ButtonEvent.Pressed, function () {
    if (speed < 100) {
        speed = speed + 10
    }
    motors.largeBC.run(speed)
})
sensors.touch2.onEvent(ButtonEvent.Pressed, function () {
    if (speed > -100) {
        speed = speed - 10
    }
    motors.largeBC.run(speed)
})
```

### Differentiation

Use **functions** (similar to LEGO EV3 My Blocks) to keep your code clean and reusable, and display the current `speed` value on the EV3 Brick screen:

* Move the speed-increase logic into an ``||functions:accelerate||`` function.
* Move the speed-decrease logic into a ``||functions:decelerate||`` function.
* Create an ``||functions:update||`` function that prints `"speed: " + speed` on the screen and updates motors ``B`` and ``C``.

### Sample Solution - Functions and Speed Display

```blocks
let speed = 0
function decelerate() {
    if (speed > -100) {
        speed = speed - 10
    }
}
function accelerate() {
    if (speed < 100) {
        speed = speed + 10
    }
}
function update() {
    brick.clearScreen()
    brick.showString("speed: " + speed, 1)
    motors.largeBC.run(speed)
}
sensors.touch1.onEvent(ButtonEvent.Pressed, function () {
    accelerate()
    update()
})
sensors.touch2.onEvent(ButtonEvent.Pressed, function () {
    decelerate()
    update()
})
```

### Share

**Think about:**

* What is the difference between a fixed number (constant) and a variable in your program?
* How do functions (``accelerate``, ``decelerate``, ``update``) make your program easier to read and reuse?

## Continue *(45 min.)*

* Click on the **JavaScript** tab and experiment with changing the step size (`10`) or adding a Brick Button to immediately reset `speed` to `0` (`stop`).
* Add a warning sound effect whenever `speed` reaches `100` or `0`.
* Document your design with a presentation, video, or commented code showing your cruise control system in action.

## Source

Adapted from the LEGO® Education MINDSTORMS® EV3 lesson [Cruise Control](https://education.lego.com/en-us/lessons/mindstorms-ev3/cruise-control/).
