/*
  A week of Christmas and New Year at the workstation: components/xmas, which is
  its own chunk and is only fetched while `festive` (but for hat.js, which the
  robot wears wherever it is). After UNTIL the site is as it was, without a
  deploy. To remove it for good: delete components/xmas and whatever mentions
  `season` or `festive`.
*/
const UNTIL = Date.parse('2027-01-08T00:00:00+03:00'); // midnight in Baghdad

export const festive = Date.now() < UNTIL;

/*
  What the season adds to the robot's life (nano/life.js), filled in by
  xmas/Christmas.jsx once it is there:
    scripts(kit)  more scripts, made out of its verbs
    sides         the commands among them, and the side (x, z) to see them from
    acts          what it also does by itself, like ACTS
    wrapped()     his present is there to be opened (Callouts.jsx)
    showing()     something fills the picture: no labels in front of it
    drop()        it was called away: hands empty, at once
    after(bot)    it has been posed: move what it holds
*/
export const season = {};
