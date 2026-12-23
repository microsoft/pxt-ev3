# Make a Puppet

Use your imagination to make a Puppet that can be used for a play or tell a story!

**Duration:** 45–90 min. · **Level:** Intermediate · **Grades:** 6–8 (ages 11–14)

![Maker – Make a Puppet Main Image](/static/lessons/maker/make-a-puppet/lego-maker-puppet.jpg)

## Connect

Puppets have been used for generations to tell stories and create characters for TV and film. They can be as simple as a thumb puppet or as complex as a moving animatronic dinosaur used in a movie.

![Puppet examples](/static/lessons/maker/make-a-puppet/puppet.png)

**Look at the photo and think about:**

* What do you see?
* Can you see any new design opportunities?
* What problems can you see?
* How could you make use of the LEGO bricks, the EV3 Programmable Brick, motors, and sensors?

### Things You’ll Need

* [@boardname@ Core Set](https://education.lego.com/en-us/products/legomindstormseducationev3coreset/5003400)

Additional materials to add to your Puppet:

* Card stock or paper
* Colored felt pens or pencils
* Fabric scraps for decoration
* Arts and crafts materials such as:
>* Cardboard
>* Construction paper
>* Foam
>* Pipe cleaners
>* Recycled materials
>* Rubber bands
>* Thin plastic sheets
>* Wire

### Prior Knowledge

Before beginning this Maker activity, it is recommended that you know how to control a motor from your @boardname@ and program it to move. You may want to try [Run Motors](/tutorials/run-motors) or [Use](/getting-started/use) before this activity. You can also try connecting two motors together to explore mechanical movement, or jump right in and tinker on your own.

## Contemplate

Follow the steps of the _Maker Design Process_ for this lesson:

* Define the Problem
* Brainstorm
* Define the Design Criteria
* Go Make
* Review and Revise Your Solution
* Communicate Your Solution

### Defining the Problem

1. What problems or storytelling ideas did you imagine?
2. Pick one problem or character idea and explain it to a partner.

### Brainstorm

Now that you have defined a problem, start to generate ideas for solving it.

### ~hint

Some things to do while brainstorming:

* Use the bricks from the LEGO set to help you brainstorm or sketch your ideas on paper.
* The goal of brainstorming is to explore as many solutions as possible. You can use the tinkering example in the Sample Solution section below as inspiration for getting started.
* Share your ideas and get some feedback. It may lead to more ideas!

### ~

### Define the Design Criteria

* You should have generated a number of ideas. Now select the best one to make.
* Write out two or three specific design criteria your design must meet.

### Go Make

It is time to start making!

* Use the components from the @boardname@ Core Set and additional materials to make your chosen solution.
* Test and analyze your design as you go and record any improvements that you make.

### Review and Revise Your Solution

* Have you managed to solve the problem that you defined?
* Look back at your design criteria. How well does your solution work?
* How can you improve your design?

### Communicate Your Solution

Now that you have finished you can:

* Make a sketch or take a photo or video of your model.
* Label the three most important parts and explain how they work.
* Share your work with others.

## Continue

### Dinosaur Puppet - Sample Solution

Explore Large Motor-to-Large Motor movement mechanically, or use this program with the Programmable Brick and a Large Motor on port ``A`` to animate the puppet’s jaw and play a dinosaur roar.

![Dinosaur Puppet Tinkering Example](/static/lessons/maker/make-a-puppet/lego-maker-puppet.jpg)

#### Programming

1. Drag a ``||motors:run large motor A||`` block inside the ``||loops:forever||`` loop, press **(+)**, set speed to `30`, and set distance to `30` degrees.
2. Drag a ``||music:play sound effect until done||`` block below it and choose ``animals trex roar``.
3. Drag another ``||motors:run large motor A||`` block below the sound block, press **(+)**, set speed to `-30`, and set distance to `40` degrees.

```blocks
forever(function () {
    motors.largeA.run(30, 30, MoveUnit.Degrees)
    music.playSoundEffectUntilDone(sounds.animalsTRexRoar)
    motors.largeA.run(-30, 40, MoveUnit.Degrees)
})
```

Click **Download** and follow the instructions to get your code onto your EV3 Brick. Press the `center` button on the EV3 Brick to run the program.

## Source

Adapted from the LEGO® Education MINDSTORMS® EV3 Maker lesson [Make a Puppet](https://education.lego.com/en-us/lessons/maker-middleschool/make-a-puppet/).
