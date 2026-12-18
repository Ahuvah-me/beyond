// prompts.js - the writing prompts. Plain text, built in, so they work offline and nothing is sent anywhere.
// Five groups of twelve. Add your own by adding a line to a group.

const PROMPT_GROUPS = {
  memory: [
    'What is the earliest memory you can still see clearly?',
    'Write about a meal that someone cooked for you and you have never forgotten.',
    'Describe the house you grew up in, room by room.',
    'Who taught you something important without meaning to?',
    'Write about a journey you made that changed how you saw things.',
    'What did you believe as a child that you now smile at?',
    'Remember a day when everything went wrong, and what it taught you.',
    'Write about a sound from your childhood that you would know anywhere.',
    'Describe the first time you felt truly proud of yourself.',
    'What object from your past would you save from a fire, and why?',
    'Write about a friendship that began by accident.',
    'Return to a place you have not visited in years. What has changed?'
  ],
  describe: [
    'Describe the sound of rain on a zinc roof.',
    'Write the street outside your window as if to someone who has never seen it.',
    'Describe a market at its busiest hour using all five senses.',
    'Describe the sky exactly as it is right now.',
    'Write about the hands of someone you love.',
    'Describe your favourite place to be alone.',
    'What does your morning smell like?',
    'Describe a stranger you noticed today, and invent their story.',
    'Write about the last time you were really hungry.',
    'Describe the light in the room where you are sitting.',
    'Write about a tree that you know well.',
    'Describe the way your town sounds at night.'
  ],
  feeling: [
    'What is weighing on you today? Put it down in words, then set it aside.',
    'Write about something you are afraid of, and what it would take to face it.',
    'What are you waiting for, and how does the waiting feel?',
    'Write about a moment today when you felt calm.',
    'What do you wish someone would ask you?',
    'Write a letter to yourself a year from now.',
    'What would you say to your younger self?',
    'Describe a decision you are putting off.',
    'What made you laugh recently, and why was it so funny?',
    'Write about something you are learning to let go of.',
    'What do you need more of in your life right now?',
    'Finish this sentence ten times: "I am someone who..."'
  ],
  whatIf: [
    'What if you woke up tomorrow with one skill you did not have today? Which one?',
    'What if a door appeared in your room that led anywhere? Where do you go first?',
    'What if you could ask one person from history one question?',
    'What if money did not matter for a year? How would you spend your days?',
    'What if you could hear what animals say? Write the conversation outside.',
    'What if tomorrow were a day with no screens at all?',
    'Write the opening line of a story that begins with a knock at the door.',
    'What if your city were quiet for a whole day? What would you notice?',
    'Invent a festival and describe how it is celebrated.',
    'What if everything you write came true by morning? Write carefully.',
    'Write about a character who has just missed the last bus home.',
    'What if you could live inside one book? Which, and what would you do?'
  ],
  gratitude: [
    'What is one moment from today worth telling someone about?',
    'Name three small things that went right today.',
    'Who helped you this week, and what did they do?',
    'What is something ordinary that you are thankful for?',
    'Write about a kindness you saw today.',
    'What did you learn today that you did not know this morning?',
    'What part of your day would you live again?',
    'Who deserves a thank-you that you have not yet given?',
    'What are you proud of this week, even if it was small?',
    'Write about something in your life that you used to wish for.',
    'What is one thing today that was story-worthy?',
    'What made today different from yesterday?'
  ]
};

// Put all the groups into one flat list
export const PROMPTS = Object.values(PROMPT_GROUPS).flat();

// A prompt that stays the same for a whole day: the number of days since 1970, modulo the list length
export function promptIndexForToday() {
  const days = Math.floor(Date.now() / 86400000);          // 86 400 000 milliseconds in a day
  return days % PROMPTS.length;                            // % gives the remainder, so the result is always inside the list
}

// A different prompt, chosen at random, never the one currently shown
export function shuffledIndex(currentIndex) {
  let next = Math.floor(Math.random() * PROMPTS.length);   // a random whole number from 0 to the last position
  while (PROMPTS.length > 1 && next === currentIndex) {    // if we picked the same one, pick again
    next = Math.floor(Math.random() * PROMPTS.length);
  }
  return next;
}