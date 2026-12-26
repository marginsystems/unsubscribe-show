// Caption beats and durations are seconds from the start of the matching voice clip.
export const lines = {
  intro: {
    speaker: 'Rick',
    text: "Nineteen years ago, you turned one PDF ninety degrees. Tonight, you'll try to stop paying for it!",
    duration: 6.99,
    beats: [
      [0, 'Nineteen years ago, you turned one PDF ninety degrees.'],
      [3.85, "Tonight, you'll try to stop paying for it!"],
    ],
  },
  rules: {
    speaker: 'Carol',
    text: 'Follow the dancer marked Cancel. Pick them when the music stops.',
    duration: 4.11,
    beats: [
      [0, 'Follow the dancer marked Cancel.'],
      [2.09, 'Pick them when the music stops.'],
    ],
  },
  r1: {
    speaker: 'Rick',
    text: 'Our CEO has a message for our loyal customers.',
    duration: 3.08,
  },
  yes1: {
    speaker: 'Carol',
    text: 'That concludes the earnings call.',
    duration: 2.01,
  },
  r2: {
    speaker: 'Rick',
    text: "That's my mom! She came in to cancel last June.",
    duration: 4.03,
    beats: [
      [0, "That's my mom!"],
      [2.0, 'She came in to cancel last June.'],
    ],
  },
  yes2: {
    speaker: 'Carol',
    text: 'She has to call from a landline.',
    duration: 2.02,
  },
  r3: {
    speaker: 'Rick',
    text: 'You asked to speak to a human!',
    duration: 2.11,
  },
  yes3: {
    speaker: 'Carol',
    text: 'He was human when you joined the queue.',
    duration: 2.7,
  },
  r4: {
    speaker: 'Rick',
    text: "Security's here! Apparently you shared your password.",
    duration: 2.83,
    beats: [
      [0, "Security's here!"],
      [1.04, 'Apparently you shared your password.'],
    ],
  },
  yes4: {
    speaker: 'Carol',
    text: 'Your wife is a separate household. She was at work.',
    duration: 4.25,
    beats: [
      [0, 'Your wife is a separate household.'],
      [3.0, 'She was at work.'],
    ],
  },
  r5: {
    speaker: 'Rick',
    text: 'Our AI spent eight million dollars analyzing your PDF.',
    duration: 3.94,
  },
  yes5: {
    speaker: 'Carol',
    text: "It's ninety percent sure that's a PDF.",
    duration: 2.67,
  },
  r6: {
    speaker: 'Rick',
    text: "Look, if you cancel, I'm back to doing kids' birthdays.",
    duration: 3.56,
  },
  yes6: {
    speaker: 'Carol',
    text: "He's very good. The children can't leave.",
    duration: 3.93,
    beats: [
      [0, "He's very good."],
      [2.11, "The children can't leave."],
    ],
  },
  slow: {
    speaker: 'Carol',
    text: 'Billing continues in real time.',
    duration: 1.95,
  },
  miss1: {
    speaker: 'Carol',
    text: "Thanks for tipping our server. It's a Dell.",
    duration: 3.83,
    beats: [
      [0, 'Thanks for tipping our server.'],
      [2.65, "It's a Dell."],
    ],
  },
  miss2: {
    speaker: 'Carol',
    text: "You've bought a second seat for your other monitor.",
    duration: 2.91,
  },
  miss3: {
    speaker: 'Carol',
    text: "You've successfully canceled your cancellation.",
    duration: 3.31,
  },
  miss4: {
    speaker: 'Carol',
    text: 'Welcome to the family plan. Your dad can rotate it too.',
    duration: 3.63,
    beats: [
      [0, 'Welcome to the family plan.'],
      [1.72, 'Your dad can rotate it too.'],
    ],
  },
  miss5: {
    speaker: 'Carol',
    text: "You've selected payroll deduction. Smart.",
    duration: 3.31,
    beats: [
      [0, "You've selected payroll deduction."],
      [2.42, 'Smart.'],
    ],
  },
  miss6: {
    speaker: 'Carol',
    text: 'The invisible service fee is now visible.',
    duration: 2.83,
  },
  miss7: {
    speaker: 'Rick',
    text: "Ooh, so close! That's Cancel in a bigger font. Different product.",
    duration: 5.0,
    beats: [
      [0, 'Ooh, so close!'],
      [1.7, "That's Cancel in a bigger font. Different product."],
    ],
  },
  miss8: {
    speaker: 'Rick',
    text: "Fantastic news! You've saved twelve dollars by spending eighty.",
    duration: 4.39,
    beats: [
      [0, 'Fantastic news!'],
      [1.62, "You've saved twelve dollars by spending eighty."],
    ],
  },
  win: {
    speaker: 'Rick',
    text: "You did it! Nineteen years. You're finally free!",
    duration: 3.79,
    beats: [
      [0, 'You did it!'],
      [0.89, "Nineteen years. You're finally free!"],
    ],
  },
  twist: {
    speaker: 'Carol',
    text: "Your subscription is canceled. We've put your PDF back the way it was.",
    duration: 5.31,
    beats: [
      [0, 'Your subscription is canceled.'],
      [2.64, "We've put your PDF back the way it was."],
    ],
  },
  lose: {
    speaker: 'Rick',
    text: "Look at that! You've unlocked our lifetime plan!",
    duration: 2.43,
    beats: [
      [0, 'Look at that!'],
      [0.74, "You've unlocked our lifetime plan!"],
    ],
  },
  doom: {
    speaker: 'Carol',
    text: 'For your convenience, your card now expires when you do.',
    duration: 3.87,
  },
  survey: {
    speaker: 'Carol',
    text: "Before we let you go, can you tell us why you're leaving?",
    duration: 3.17,
  },
  rotate: {
    speaker: 'Rick',
    text: "One rotation? My daughter's in college. You put her there.",
    duration: 4.82,
    beats: [
      [0, 'One rotation?'],
      [1.62, "My daughter's in college."],
      [3.36, 'You put her there.'],
    ],
  },
  free: {
    speaker: 'Carol',
    text: "We've acquired them. Welcome back.",
    duration: 2.71,
    beats: [
      [0, "We've acquired them."],
      [1.68, 'Welcome back.'],
    ],
  },
  death: {
    speaker: 'Carol',
    text: "I'm sorry for your loss. May I speak to the account holder?",
    duration: 3.93,
    beats: [
      [0, "I'm sorry for your loss."],
      [2.05, 'May I speak to the account holder?'],
    ],
  },
  script: {
    speaker: 'Rick',
    text: "You automated it? Can you do payroll? I'm still missing June.",
    duration: 5.01,
    beats: [
      [0, 'You automated it?'],
      [1.58, 'Can you do payroll?'],
      [3.19, "I'm still missing June."],
    ],
  },
  cross: {
    speaker: 'Carol',
    text: "Draw an X in the box to confirm you're a real person.",
    duration: 3.07,
  },
  review: {
    speaker: 'Rick',
    text: "Five stars! And there's your signature. Folks, we couldn't make this stuff up.",
    duration: 5.15,
    beats: [
      [0, 'Five stars!'],
      [1.3, "And there's your signature."],
      [2.99, "Folks, we couldn't make this stuff up."],
    ],
  },
  ink: {
    speaker: 'Carol',
    text: "Sir. I know what you're thinking of drawing.",
    duration: 3.06,
    beats: [
      [0, 'Sir.'],
      [1.2, "I know what you're thinking of drawing."],
    ],
  },
  resub: {
    speaker: 'Carol',
    text: 'Rotated. Welcome back to PDF Rotator Pro.',
    duration: 4.1,
    beats: [
      [0, 'Rotated.'],
      [1.39, 'Welcome back to PDF Rotator Pro.'],
    ],
  },
  bonus: { speaker: 'Rick', text: "I knew you'd be back!", duration: 2.46 },
}
