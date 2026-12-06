export const RULES = [
    {
        tab: 'How to play',
        intro: 'Build a chain reaction from the available parts and complete the level goal.',
        cards: [
            ['Goal', 'Read the goal above the field. If there are several, complete all of them. The button with the "?" icon shows the level hint.'],
            ['Placing', 'Drag a part from the "Parts" panel onto the field. The level\'s starting parts are fixed. If the new position is not allowed, the part turns red.'],
            ['Rotating', 'Select a part and drag the round handle, if it has one. On a computer you can use the mouse wheel or the R and Shift + R keys.'],
            ['Removing', 'To put the selected part back in your stock, press the red cross, Delete or Backspace. The basket at the top returns all the parts you added.'],
            ['Connecting', 'Select a belt, wire or fuse, then tap the two highlighted points. Tap an empty spot to cancel the connection.'],
            ['Running', 'Press "Start" to test the machine. "Stop" returns the parts to their starting positions. On the keyboard, the space bar does both.'],
            ['Ball example', 'Tilt a plank toward the trampoline. The ball rolls down the plank, bounces off the trampoline and can fly over an obstacle.'],
            ['Button example', 'Aim the crate at the button connected to the fan. The crate presses the button, and the fan moves the balloon.']
        ]
    },
    {
        tab: 'Objects',
        intro: 'Weight, bounce and direction of movement decide how objects pass on a push.',
        parts: {
            ball: 'Rolls down tilted planks and bounces off surfaces. It can press buttons, pass through pipes and land in a basket.',
            heavyBall: 'A heavy metal ball with a weak bounce. Magnets pull it. Use it as a counterweight or for a basket marked "iron balls".',
            bouncyBall: 'A light ball with a strong bounce. Great for pipes and ball baskets.',
            crate: 'The crate falls, slides and pushes other parts. It can press a button with its weight or land in a crate basket.',
            domino: 'Stays in place until a moving object pushes it. Line up several dominoes in a row to pass the push along.',
            balloon: 'Floats up. A fan blows the balloon away, a rope can hold it, and spikes and flames pop it.',
            plank: 'A fixed support. Tilt a plank to make objects roll or slide the way you need.',
            wall: 'A fixed obstacle. It blocks the way for objects and can shade a solar panel.',
            spikes: 'Pop a balloon at a touch. For other objects they are just an obstacle.'
        }
    },
    {
        tab: 'Motion',
        intro: 'Steer objects, bounce them and move them between parts of the machine.',
        parts: {
            trampoline: 'Bounces an object when it hits the working surface. Rotate the trampoline to change the direction of the bounce.',
            seesaw: 'A plank on a support that tilts under weight. Load one end to lift the other.',
            fan: 'Pushes objects in front of it with air. It works best on light objects, like a balloon. A button switches it on and off.',
            conveyor: 'Carries objects. A model with its own motor is switched by a button. A drive conveyor works when a belt spins one of its rollers.',
            pipe: 'Carries a ball to the next pipe of the same color. Rotate the exit pipe to set the direction it shoots out.',
            spring: 'Launches an object from its plate once. It goes off on touch or from a connected button, depending on the setting.',
            ramp: 'A curved slope speeds up an object moving toward the raised edge and sends it into a jump.',
            bucket: 'A movable container. Objects inside add weight, so the bucket can be used as a counterweight.',
            pulley: 'A free wheel on a fixed axle. An object rolling over the wheel spins it.'
        }
    },
    {
        tab: 'Mechanisms',
        intro: 'Orange arrows show the direction of the drive, and red marks show a jam.',
        parts: {
            gear: 'Passes rotation to a neighboring gear when the teeth touch. The neighbor spins the opposite way, and the bigger one spins slower.',
            belt: 'Passes rotation between shafts. The orange cross on a selected belt crosses it and changes the direction of rotation. A belt that is stretched too far slips off.',
            rack: 'Moves along its teeth when a spinning gear meshes with them. It pushes objects with its ends and stops when the teeth run out.',
            paddleWheel: 'Spin the shaft with a belt. The paddles hit objects that land in their way.',
            winch: 'Clockwise rotation winds up the rope and lifts the platform. Rotation the other way lowers it.',
            gate: 'When the shaft spins in either direction, the gate goes up and stays open.',
            drawbridge: 'Starts raised. When the shaft spins in either direction, the bridge lowers to horizontal and makes a passage.',
            rope: 'At the start, the free end ties itself to a movable object if it lands on it. Scissors or flames can free the object.',
            scissors: 'Cut a rope that runs into the blades as it moves. If something falls on the scissors or a connected button is pressed, the blades snap and cut a rope nearby.',
            hoist: 'A rope connects two cups or buckets. When the heavier side goes down, the lighter one goes up.'
        }
    },
    {
        tab: 'Electricity',
        intro: 'Close the circuit from the "+" of the source through a device to the "−". Connecting "+" and "−" directly causes a short circuit.',
        parts: {
            battery: 'Powers a closed circuit. Connect it to both contacts of the battery.',
            wire: 'Connect it to two free copper contacts within the length of the wire. A contact can have only one wire. Contacts that overlap connect even without one.',
            switch: 'Flips the circuit between closed and open after the lever is hit or a signal comes from a connected button.',
            pushButton: 'Closes the electric circuit while an object presses on it. When the pressure is gone, the circuit opens.',
            bulb: 'Shines from current, lights up a solar panel and can be a level goal.',
            motor: 'When current flows through the motor, the wheel pushes objects it touches, and the shaft passes rotation to other parts through a belt.',
            magnet: 'With current, it pulls a heavy ball and a magnet ball to its working surface. When the current stops, it lets them go.',
            generator: 'Supplies current while a belt spins its shaft. Connect the contacts to a closed circuit, like a battery.',
            solarPanel: 'Gives current when a nearby lamp or bulb that is on shines on its front with nothing in the way. Light from a bulb in the panel\'s own circuit does not count.'
        }
    },
    {
        tab: 'Magnets',
        intro: 'Opposite poles attract, same poles repel. Red means N, blue means S.',
        parts: {
            barMagnet: 'A permanent magnet works in front of its working surface. Either pole pulls a heavy ball, and the reaction of a magnet ball depends on the color.',
            magnetBall: 'Rolls, passes through pipes and fits ball baskets. It reacts to a permanent magnet and an electromagnet.'
        }
    },
    {
        tab: 'Fire',
        intro: 'A flame lights a candle, a fuse and a rocket, burns through a rope, pops a balloon and heats a steam engine.',
        parts: {
            candle: 'Lights from a flame near its wick or from a connected button. It can already be burning at the start.',
            piezo: 'Gives a short spark with every new press. The spark can light a fuse or another part nearby.',
            fuse: 'Connects two fire points: a wick, a spark spot, the tail of a rocket or the middle of a rope. From the spot where it catches, the fire runs to both ends.',
            rocket: 'Launches from fire near its tail, from a connected button or from a hit, if that mode is on. The exhaust sets nearby parts on fire.',
            steamEngine: 'Put a flame under the boiler. After it heats up, the flywheel spins a belt. When the flame goes out, the engine cools down and stops.'
        }
    },
    {
        tab: 'Goals',
        intro: 'The level goal tells you what result is needed. Stars add to your score for the level.',
        parts: {
            basket: 'Keep the right object in the basket for about half a second. A basket can accept balls, crates, bouncy balls, metal or any moving objects.',
            button: 'Goes off once per run when an object touches it. It can be a goal or control a fan, conveyor, lamp, scissors, spring, switch, candle or rocket.',
            lamp: 'Is switched by a connected button or shines from the start. It can light a solar panel and be a level goal.',
            star: 'An object that passes through it picks it up. Collect stars before you complete the goal to raise your score.'
        }
    }
];
