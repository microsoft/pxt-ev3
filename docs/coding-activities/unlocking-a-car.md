# Unlocking a Car

Design a way to use passcodes to protect cars from thieves.

**Duration:** 45–90 min. · **Level:** Advanced · **Grades:** 6–8 (ages 11–14)

![Unlocking a car with a key fob](/static/lessons/coding-activities/unlocking-a-car/unlock-car-key.jpg)

## Connect *(5 min.)*

Today it is possible to start a car without inserting a metal key. A “smart key” or fob lets the engine start remotely when the driver presses the right combination of buttons and pedals. In this lesson you will use a combination of sensors and Boolean logic to unlock and start your robot.

**Think about:**

* How do electronic keys work?
* How can we ensure that each key is only able to open one car?

## Construct *(15–30 min.)*

### Build

Construct the Robot Educator [EV3 Base Model](https://assets.education.lego.com/v3/assets/blt293eea581807678a/blt99390cb485c44a1c/5ebea9587c56c17cfc07c7e4/ev3-rem-driving-base.pdf?locale=en-us), and add the Ultrasonic Sensor pointing forward. (For the Differentiation task, also connect a Touch Sensor to port ``1`` to act as a brake or clutch pedal.)

[![EV3 Ultrasonic Sensor Driving Base](/static/lessons/common/ev3-ultrasonic-sensor-driving-base.jpg)](https://assets.education.lego.com/v3/assets/blt293eea581807678a/blt3c5fcbc1ffb03464/5ebea94053f8071a9a3f3d1f/ev3-ultrasonic-sensor-driving-base.pdf?locale=en-us)

[![Touch Sensor](/static/lessons/make-it-smarter/ev3-parts-touch-sensor.jpg)](https://le-www-live-s.legocdn.com/sc/media/files/support/mindstorms%20ev3/building-instructions/design%20engineering%20projects/touch%20sensor-868fda1b9d6070a0a034fb22456a7fc9.pdf)

### ~hint

If clicking the above images doesn't open the instructions, right-click on the image and choose "Save link as..." to download the PDF.

### ~

### Check

Before you program, check:

* Are the wires correctly connected from the motors to ports ``B`` and ``C``?
* Are the wheels correctly installed?
* Are the wheels rotating freely?
* Are the wires correctly connected from the Ultrasonic Sensor to port ``4``?

### Program

Program your robot to detect the presence of the driver first, and then detect when the driver presses the ignition button:

* **Ultrasonic Sensor (port ``4``):** simulates the key fob inside the driver’s pocket (“entering the bubble”).
* **Brick Button (`up`):** acts as the ignition start button.
* **Brick Display:** acts as the car dashboard showing status messages.

### ~hint

Consider using these blocks in your solution:

```block
pauseUntil(() => sensors.ultrasonic4.distance() < 5)
brick.showString("Welcome", 4)
brick.buttonUp.pauseUntil(ButtonEvent.Pressed)
brick.showString("Ignition", 5)
```

### ~

### Sample Solution - Presence Detection and Car Ignition in Sequence

1. Wait until the Ultrasonic Sensor on port ``4`` detects an object closer than `5 cm`.
2. Show `"Welcome"` on the Brick Display.
3. Wait until the `up` Brick Button is pressed.
4. Show `"Ignition"` on the Brick Display, wait `3` seconds, then clear the screen.

```blocks
pauseUntil(() => sensors.ultrasonic4.distance() < 5)
brick.clearScreen()
brick.showString("Welcome", 4)
brick.buttonUp.pauseUntil(ButtonEvent.Pressed)
brick.showString("Ignition", 5)
pause(3000)
brick.clearScreen()
```

### Download and test

Click **Download** and follow the instructions to get your code onto your EV3 Brick. Hold your hand or an object close to the Ultrasonic Sensor, then press the `up` button. Once it works, try placing the sequence inside a loop.

## Contemplate *(35 min.)*

Now require **both** inputs **simultaneously** using Boolean `and` logic (`&&`) inside a forever loop, so the car only starts when the key fob is present and the ignition button is pressed at the same time.

### Sample Solution - Simultaneous Conditions to Start a Car

1. Check forever:
2. If the Ultrasonic Sensor distance is less than `4 cm` **and** the `up` Brick Button is pressed:
3. Play the motor start and motor idle sound effects.

```blocks
forever(function () {
    if (sensors.ultrasonic4.distance() < 4 && brick.buttonUp.isPressed()) {
        music.playSoundEffectUntilDone(sounds.mechanicalMotorStart)
        music.playSoundEffectUntilDone(sounds.mechanicalMotorIdle)
    }
})
```

### Differentiation

Design a passcode that requires **three** simultaneous criteria before the car starts:

* The key fob is inside the car (Ultrasonic Sensor distance `< 4 cm` on port ``4``).
* The brake or clutch pedal is pressed (connect a Touch Sensor to port ``1``).
* The `enter` ignition button is pressed on the Brick.

Display a `"Locked"` error message whenever all three conditions are not met.

### Sample Solution - Three Simultaneous Conditions to Start a Car

```blocks
forever(function () {
    if (sensors.ultrasonic4.distance() < 4 && (sensors.touch1.isPressed() && brick.buttonEnter.isPressed())) {
        brick.clearScreen()
        brick.showString("Ignition", 4)
        music.playSoundEffectUntilDone(sounds.mechanicalMotorStart)
        music.playSoundEffectUntilDone(sounds.mechanicalMotorIdle)
    } else {
        brick.clearScreen()
        brick.showString("Locked", 4)
    }
    pause(100)
})
```

### Share

**Think about:**

* How does using Boolean `and` logic differ from waiting for inputs one after another in sequence?
* How could you extend this passcode logic with a specific sequence or timing window so unauthorized users cannot start the car?

## Continue *(45 min.)*

* Click on the **JavaScript** tab and experiment with changing the threshold distances or combining `||` (`or`) and `&&` (`and`) conditions.
* Drive motors ``B`` and ``C`` once the ignition condition succeeds, and stop them when a Touch Sensor or button locks the car again.
* Document your solution with a video or commented code showing all three conditions working together.

## Source

Adapted from the LEGO® Education MINDSTORMS® EV3 lesson [Unlocking a Car](https://education.lego.com/en-us/lessons/mindstorms-ev3/unlocking-a-car/).
