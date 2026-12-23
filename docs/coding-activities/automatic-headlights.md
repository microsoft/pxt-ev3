# Automatic Headlights

Design car features that will improve nighttime driving safety.

**Duration:** 45–90 min. · **Level:** Intermediate · **Grades:** 6–8 (ages 11–14)

[![Blinding headlights at night — click to watch Connect video](/static/lessons/coding-activities/automatic-headlights/headlights-blinding.jpg)](https://legoeducation.23video.com/v.ihtml/player.html?token=47ba7beab1c92632ae678d80b5a7ef99&source=embed&photo%5fid=19837729)

## Connect *(5 min.)*

Click the image above (or open the [Connect video](https://legoeducation.23video.com/v.ihtml/player.html?token=47ba7beab1c92632ae678d80b5a7ef99&source=embed&photo%5fid=19837729)) to watch the intro video.

**Think about:**

* What are the dangers of driving at night?
* How can we define the concept of ambient light?
* How can drivers be assisted in their nighttime driving?

During this lesson you will explore how changes in ambient light can trigger reactions in programs, and how controlling a program through a decision uses Boolean logic.

## Construct *(15–30 min.)*

### Build

Construct the Robot Educator Driving Base model, and add the Color Sensor pointing forward so it can measure ambient light. (You can also add a Touch Sensor if you build the manual override in the Differentiation task.)

[![EV3 Robot Driving Base](/static/lessons/coding-activities/autonomous-parking/ev3-robot-driving-base.jpg)](https://assets.education.lego.com/v3/assets/blt293eea581807678a/bltdd974fa1f435a9b7/5ebea8084f8f8f50c7a8b1ff/ev3-rem-driving-base.pdf?locale=en-us)

[![Color Sensor](/static/lessons/make-it-smarter/ev3-parts-color-sensor-1.jpg)](https://le-www-live-s.legocdn.com/sc/media/files/support/mindstorms%20ev3/building-instructions/design%20engineering%20projects/color%20sensor_v1-16a7231bdc187cd88a8da120c68f58d5.pdf)

### ~hint

If clicking the above images doesn't open the instructions, right-click on the image and choose "Save link as..." to download the PDF.

### ~

### Check

Before you program, check:

* Are the wires correctly connected from the motors to ports ``B`` and ``C``?
* Are the wheels correctly installed?
* Are the wheels rotating freely?
* Are the wires correctly connected from the Color Sensor to port ``3``?

### Program

The Color Sensor has three modes:

* **Color** — detects LEGO® system colors
* **Ambient Light Intensity** — detects light levels in the environment
* **Reflected Light Intensity** — measures light from the Color Sensor reflected off a nearby surface

Write a program using the Color Sensor in **Ambient Light Intensity** mode to simulate automatic headlights. You can represent the headlights by showing a light bulb image (`objectsLightOn`) on the EV3 Brick Display or changing the Brick Status Light.

Tip: Shine a flashlight at the Color Sensor or cover it with your hand to create a change in ambient light.

### ~hint

Consider using these blocks in your solution:

```block
sensors.color3.setThreshold(Light.Dark, 15)
sensors.color3.pauseUntilLightDetected(LightIntensityMode.Ambient, Light.Dark)
brick.showImage(images.objectsLightOn)
```

### ~

### Sample Solution - Autonomous Ambient Light Detection

1. Set the dark threshold for the Color Sensor on port ``3`` to `15`.
2. Wait until the ambient light intensity drops below `15` (`dark`).
3. Show the light bulb image on the EV3 Brick Display.
4. Wait `5` seconds, then clear the screen.

```blocks
sensors.color3.setThreshold(Light.Dark, 15)
sensors.color3.pauseUntilLightDetected(LightIntensityMode.Ambient, Light.Dark)
brick.showImage(images.objectsLightOn)
pause(5000)
brick.clearScreen()
```

### Download and test

Click **Download** and follow the instructions to get your code onto your EV3 Brick. Test covering the Color Sensor or dimming the lights, and observe how the display responds.

## Contemplate *(35 min.)*

Create a program that reacts continuously to changes in ambient light intensity so the headlights turn on when it becomes dark and turn off again when it becomes bright. Remember to monitor and tune your threshold value (`15`) for the lighting conditions in your room.

### Sample Solution - React to Ambient Light Detection

1. Set the `dark` and `bright` thresholds for the Color Sensor on port ``3`` to `15`.
2. Repeat forever:
3. Wait until ambient light drops below `15` (`dark`) and show the light bulb image.
4. Wait until ambient light rises above `15` (`bright`) and clear the screen.

```blocks
sensors.color3.setThreshold(Light.Dark, 15)
sensors.color3.setThreshold(Light.Bright, 15)
forever(function () {
    sensors.color3.pauseUntilLightDetected(LightIntensityMode.Ambient, Light.Dark)
    brick.showImage(images.objectsLightOn)
    sensors.color3.pauseUntilLightDetected(LightIntensityMode.Ambient, Light.Bright)
    brick.clearScreen()
})
```

### Differentiation

Use event handlers alongside a loop to combine **automatic** ambient light control with a **manual** light switch. Attach a Touch Sensor to port ``1`` (or use a Brick Button) as a manual override so bumping it toggles the headlights manually.

### Sample Solution - Manual Control over Autonomous Ambient Light Detection

```blocks
let manualOn = false
sensors.touch1.onEvent(ButtonEvent.Bumped, function () {
    manualOn = !(manualOn)
    if (manualOn) {
        brick.showImage(images.objectsLightOn)
    } else {
        brick.clearScreen()
    }
})
forever(function () {
    if (!(manualOn)) {
        if (sensors.color3.light(LightIntensityMode.Ambient) < 15) {
            brick.showImage(images.objectsLightOn)
        } else {
            brick.clearScreen()
        }
    }
    pause(100)
})
```

### Share

**Think about:**

* Ask another group to test your program and compare what you expected to happen versus what actually happened.
* Did anything about how the ambient light sensor behaved surprise you? How could you calibrate or adjust the threshold for different rooms?

## Continue *(45 min.)*

* Click on the **JavaScript** tab and experiment with changing the threshold (`15`) or adding Brick Status Light feedback (`Brick Status Light`).
* Read the live ambient light value on the EV3 Brick screen using ``||brick:show value||`` while testing with a flashlight.
* Try combining automatic headlights with driving forward using the motors on ports ``B`` and ``C``.

## Source

Adapted from the LEGO® Education MINDSTORMS® EV3 lesson [Automatic Headlights](https://education.lego.com/en-us/lessons/mindstorms-ev3/automatic-headlights/).
