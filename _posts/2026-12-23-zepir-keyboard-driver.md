---
layout: post
title: "Writing a Keyboard Driver for a Pocket-Sized Linux Computer"
description: "Moving the ZEPIR handheld's 70-key keyboard from a Python script to C, and everything that broke on the way."
---

This summer a [ZEPIR](https://www.tindie.com/products/bobricius/zepir-raspberry-pi-zero-mini-computer-handheld/) arrived in the mail. It's a small board that turns a Raspberry Pi Zero into a handheld Linux computer, with a tiny 320x240 screen and a 70-key keyboard. I put a Pi Zero 2 W in mine.

Then I looked at what was using the most CPU. It was the keyboard.

### How 70 keys fit on 17 pins

There's no keyboard controller here. The keys are wired straight to the Pi's GPIO pins in a grid of 10 rows and 7 columns. To find out what's pressed, you pull one row low, check which columns went low with it, and move on to the next row.

A Python script was doing this up to 60 times a second. Every pass switched each row pin to output and back to input, then read all 70 positions one at a time. That's about 1,200 pin reconfigurations and 4,200 reads per second, whether or not I was typing.

I was working through this with Claude, and we tried trimming the Python first. It was still too heavy, so I decided to go to C.

### Faster, and completely broken

The first C version turned everything I typed into garbage.

The first suspect was a missing `EV_SYN` registration in the virtual keyboard setup. It sounded convincing, and it was wrong. Adding it changed nothing, and the driver I ended up with doesn't have it.

The better suspects were electrical:

- **Idle rows.** The original script let unused rows float. The "optimized" version held them high instead. In a grid without diodes, pressing two keys in the same column then connects a high pin to a low one.
- **Timing.** Python is slow enough to give the pins time to settle. C isn't. The new code pulled a row low and read the columns immediately.

So the slow parts of the old script may have been doing useful work. The version I published uses `libgpiod`, and it waits 50 microseconds after selecting each row before reading it:

```c
gpiod_line_request_set_value(row_req, rows_pins[i],
                             GPIOD_LINE_VALUE_INACTIVE);

// Short delay for electrical stabilization
usleep(50);
```

### The backslash that was really Insert

Next problem: I couldn't type a pipe. On a Linux machine, that's a crisis.

Backslash didn't work either, but pressing it twice printed this:

```
^[[2~
```

That's the escape code a terminal gets from the **Insert** key. Backslash and Insert were swapped, and I soon found that Delete and Backspace were too.

One theory was a bad solder joint, and I could have spent an evening with a multimeter. But the swaps were clean pairs, so I fixed them where it was easiest: four entries in the driver's key map.

### What I took from it

- **Find out why slow code is slow before you remove it.** Some of that slowness might be holding things together.
- **A convincing explanation still needs a test.** The `EV_SYN` theory was neat, and it cost me a rebuild to learn it was wrong.
- **Read the garbage.** `^[[2~` looked like noise, but it named the exact key.

### What's next

The driver still holds idle rows high, so combinations in the same column, like Ctrl+Shift or Alt+Tab, are the ones I want to look at next. `libgpiod` has an open-drain mode that should let those rows float again without going back to the slow way.

The code is one small C file, and it's on GitHub:

[**GitHub: xaymup/zepir-keyboard**](https://github.com/xaymup/zepir-keyboard)

If you have a ZEPIR, give it a try and tell me what breaks.
