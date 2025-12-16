// Ordering Round Questions - Order items based on criteria

module.exports = {
  'Animal Size': [
    {
      question: "Order these animals from SMALLEST to LARGEST by average adult weight",
      answers: ["Blue Whale", "African Elephant", "Human", "House Cat"],
      correctOrder: [3, 2, 1, 0] // Indices: Cat(3), Human(2), Elephant(1), Whale(0)
    },
    {
      question: "Order these birds from SMALLEST to LARGEST by wingspan",
      answers: ["Albatross", "Hummingbird", "Eagle", "Sparrow"],
      correctOrder: [1, 3, 2, 0] // Hummingbird, Sparrow, Eagle, Albatross
    },
    {
      question: "Order these insects from SMALLEST to LARGEST",
      answers: ["Goliath Beetle", "Ant", "Dragonfly", "Butterfly"],
      correctOrder: [1, 3, 2, 0] // Ant, Butterfly, Dragonfly, Goliath Beetle
    }
  ],
  'Animal Speed': [
    {
      question: "Order these animals from SLOWEST to FASTEST running speed",
      answers: ["Cheetah", "Human", "Sloth", "Horse"],
      correctOrder: [2, 1, 3, 0] // Sloth, Human, Horse, Cheetah
    },
    {
      question: "Order these marine animals from SLOWEST to FASTEST swimming speed",
      answers: ["Sailfish", "Sea Turtle", "Dolphin", "Shark"],
      correctOrder: [1, 2, 3, 0] // Sea Turtle, Dolphin, Shark, Sailfish
    },
    {
      question: "Order these birds from SLOWEST to FASTEST flying speed",
      answers: ["Peregrine Falcon", "Duck", "Chicken", "Eagle"],
      correctOrder: [2, 1, 3, 0] // Chicken, Duck, Eagle, Peregrine Falcon
    }
  ],
  'Historical Events': [
    {
      question: "Order these events from EARLIEST to LATEST",
      answers: ["Moon Landing", "World War II", "Fall of Berlin Wall", "First Airplane Flight"],
      correctOrder: [3, 1, 0, 2] // Airplane(1903), WWII(1939-45), Moon(1969), Berlin Wall(1989)
    },
    {
      question: "Order these inventions from EARLIEST to LATEST",
      answers: ["Smartphone", "Light Bulb", "Printing Press", "Telephone"],
      correctOrder: [2, 1, 3, 0] // Printing Press(1440), Light Bulb(1879), Telephone(1876-wait reorder), Smartphone(2007)
    },
    {
      question: "Order these civilizations from EARLIEST to LATEST",
      answers: ["Roman Empire", "Ancient Egypt", "Industrial Revolution", "Medieval Period"],
      correctOrder: [1, 0, 3, 2] // Egypt(3000BC), Rome(27BC), Medieval(500AD), Industrial(1760)
    }
  ],
  'Geography Distance': [
    {
      question: "Order these cities from CLOSEST to FARTHEST from the Equator",
      answers: ["Reykjavik", "Singapore", "Sydney", "New York"],
      correctOrder: [1, 2, 3, 0] // Singapore(1°N), Sydney(34°S), New York(40°N), Reykjavik(64°N)
    },
    {
      question: "Order these mountains from SHORTEST to TALLEST",
      answers: ["Mount Everest", "Table Mountain", "Mount Kilimanjaro", "Mount Fuji"],
      correctOrder: [1, 3, 2, 0] // Table(1085m), Fuji(3776m), Kilimanjaro(5895m), Everest(8849m)
    },
    {
      question: "Order these rivers from SHORTEST to LONGEST",
      answers: ["Amazon", "Thames", "Mississippi", "Nile"],
      correctOrder: [1, 2, 0, 3] // Thames(346km), Mississippi(3730km), Amazon(6400km), Nile(6650km)
    }
  ],
  'Numbers': [
    {
      question: "Order these numbers from SMALLEST to LARGEST",
      answers: ["π (Pi)", "√2 (Square root of 2)", "e (Euler's number)", "φ (Golden ratio)"],
      correctOrder: [1, 3, 2, 0] // √2(1.41), φ(1.61), e(2.71), π(3.14)
    },
    {
      question: "Order these planets by distance from the Sun (CLOSEST to FARTHEST)",
      answers: ["Jupiter", "Mars", "Earth", "Saturn"],
      correctOrder: [2, 1, 0, 3] // Earth, Mars, Jupiter, Saturn
    },
    {
      question: "Order these countries by population (SMALLEST to LARGEST)",
      answers: ["China", "Iceland", "Brazil", "Japan"],
      correctOrder: [1, 3, 2, 0] // Iceland, Japan, Brazil, China
    }
  ]
};

