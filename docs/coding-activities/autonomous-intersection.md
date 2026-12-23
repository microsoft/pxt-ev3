# Autonomous Intersection

Design an autonomous car that can safely cross an intersection.

**Duration:** 120+ min. · **Level:** Advanced · **Grades:** 6–8 (ages 11–14)

![Green traffic light at an intersection](/static/lessons/coding-activities/autonomous-intersection/traffic-light-green.jpg)

## Connect

### Design Brief

Crossing intersections safely is a major challenge for autonomous car designers. Cars must stay alert to danger at all times—detecting other vehicles and traffic lights while controlling their speed during driving and turning.

Your challenge is to design an autonomous vehicle that can safely cross an intersection. Your solution must be able to:

* Drive to an intersection, properly signal, and turn right.
* Repeat the sequence turning left.
* Detect traffic lights and react accordingly to their signals.
* Detect other cars and react accordingly.

### Setup

Design your classroom intersection track so it provides real-world context for the challenge. Here is a suggested intersection layout, where **A** marks the traffic light position and **B** marks the stop line:

![Intersection setup diagram](/static/lessons/coding-activities/autonomous-intersection/setup-intersection-robot.jpg)

### Brainstorm

Look at the design brief and generate multiple possible solutions before choosing your hardware and code architecture:

* Which sensors and indicators from earlier lessons will you combine (Color Sensor, Ultrasonic Sensor, Gyro Sensor, Brick Status Light)?
* Will you need to adjust the physical sensor placement on your robot?
* Write down or sketch your possible designs and pseudocode.

### Select the Best Solution

Weigh the pros and cons of each idea with your team and decide on the final design to build and program.

## Construct

### Build and Program a Solution

Start from the EV3 Driving Base and add the sensors needed for your intersection design (such as a Color Sensor on port ``3`` for stop lines or traffic signals, and an Ultrasonic Sensor on port ``4`` to detect other vehicles).

[![EV3 Robot Driving Base](/static/lessons/coding-activities/autonomous-parking/ev3-robot-driving-base.jpg)](https://assets.education.lego.com/v3/assets/blt293eea581807678a/bltdcfff19300486a0e/5ebeac94daab7c7c2a544e23/ev3-rem-driving-base.pdf?locale=en-us)

### ~hint

If clicking the above image doesn't open the instructions, right-click on the image and choose "Save link as..." to download the EV3 Base Model PDF.

Here are useful building-block ideas combining the skills from the previous lessons:

```block
sensors.ultrasonic4.pauseUntil(UltrasonicSensorEvent.ObjectNear)
sensors.color3.pauseUntilColorDetected(ColorSensorColor.Green)
brick.setStatusLight(StatusLight.OrangeFlash)
motors.largeBC.tank(50, 0, 180, MoveUnit.Degrees)
```

### ~

### Sample Starter Idea - Stop at Traffic Light or Obstacle, Signal, and Turn

1. Drive forward while watching for obstacles (`< 20 cm`) or a red signal (`ColorSensorColor.Red`).
2. If an obstacle is ahead, stop until the path is clear.
3. At a red signal, stop and wait until the light turns green (`ColorSensorColor.Green`).
4. Activate the turn indicator (`StatusLight.OrangeFlash`), turn through the intersection, and turn off the indicator.

```blocks
brick.setStatusLight(StatusLight.Off)
while (true) {
    if (sensors.ultrasonic4.distance() < 20) {
        motors.stopAll()
    } else if (sensors.color3.color() == ColorSensorColor.Red) {
        motors.stopAll()
        sensors.color3.pauseUntilColorDetected(ColorSensorColor.Green)
        brick.setStatusLight(StatusLight.OrangeFlash)
        motors.largeBC.tank(40, 0, 220, MoveUnit.Degrees)
        brick.setStatusLight(StatusLight.Off)
    } else {
        motors.largeBC.steer(0, 40)
    }
    pause(50)
}
```

## Contemplate

### Test and Analyze

Test your vehicle on the intersection setup and evaluate how reliably it stops, detects signals, avoids collisions, and completes right and left turns.

### Review and Revise

Refine your sensor thresholds, turning angles, and collision-avoidance logic until your robot consistently meets all four criteria in the design brief.

### Communicate

Share your learning process, engineering trade-offs, and final robot demonstration with your class using video, photos, or commented code.

## Continue

* Switch to the **JavaScript** tab and compare text-based programming with blocks, organizing maneuvers into reusable functions (such as `turnLeft`, `turnRight`, and `checkTraffic`).
* Add a Gyro Sensor or encoder counts for more repeatable left and right turns at intersections.

## Source

Adapted from the LEGO® Education MINDSTORMS® EV3 lesson [Autonomous Intersection](https://education.lego.com/en-us/lessons/mindstorms-ev3/autonomous-intersection/).
