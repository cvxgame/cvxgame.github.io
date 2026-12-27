/* Поля с бумажных листов учителя.
   При выборе режима игра всегда ставит именно эти слова.
   Кнопка «Перемешать слова» может заменить их на подходящие из списков ниже. */

window.VOCAB = {
  modes: [
    {
      id: "pres-simple-cont",
      title: "Pres. Cont., Pres. Simple",
      lead: "Mary / her friends · often, now, usually",
      layout: "pair",
      split: true,
      leftLabel: "Mary",
      rightLabel: "her friends",
      columns: ["dance", "watch TV", "paint", "cook", "ride a bike", "talk on the phone", "play the piano", "listen to music"],
      rows: ["often", "now", "usually", "every day", "at the moment", "on Sundays", "Look!", "sometimes", "seldom"],
      altColumns: ["dance", "watch TV", "paint", "cook", "ride a bike", "talk on the phone", "play the piano", "listen to music", "read a book", "swim", "play football", "write a letter", "draw", "sing", "do homework", "clean the room"],
      altRows: ["often", "now", "usually", "every day", "at the moment", "on Sundays", "Look!", "sometimes", "seldom", "always", "right now", "every morning", "today", "Listen!", "never", "currently", "on Mondays", "still"]
    },
    {
      id: "pres-cont-past",
      title: "Pr. S, Pr. Cont, Past S",
      lead: "Mary / her friends · yesterday, now, every week",
      layout: "pair",
      split: true,
      leftLabel: "Mary",
      rightLabel: "her friends",
      columns: ["play football", "ring to me", "walk with the dog", "work in the hospital", "skate", "cook breakfast", "catch the mouse", "study English"],
      rows: ["yesterday", "now", "every week", "last month", "usually", "at the moment", "often", "Look!", "last Monday"],
      altColumns: ["play football", "ring to me", "walk with the dog", "work in the hospital", "skate", "cook breakfast", "catch the mouse", "study English", "play tennis", "feed the cat", "wash the car", "ride a horse", "visit grandma", "clean the room"],
      altRows: ["yesterday", "now", "every week", "last month", "usually", "at the moment", "often", "Look!", "last Monday", "two days ago", "right now", "every day", "last year", "always", "today", "sometimes", "Listen!", "last Sunday"]
    },
    {
      id: "four-tenses",
      title: "Pr. S, Pres. Cont, Past S, Fut. S",
      lead: "Mary / her friends · soon, tomorrow, yesterday",
      layout: "pair",
      split: true,
      leftLabel: "Mary",
      rightLabel: "her friends",
      columns: ["take", "bring", "wash", "watch TV", "buy", "study", "build", "paint"],
      rows: ["soon", "an hour ago", "sometimes", "tomorrow", "at the moment", "yesterday", "once a week", "in a month", "now"],
      altColumns: ["take", "bring", "wash", "watch TV", "buy", "study", "build", "paint", "cook", "write", "clean", "open", "close", "help"],
      altRows: ["soon", "an hour ago", "sometimes", "tomorrow", "at the moment", "yesterday", "once a week", "in a month", "now", "next week", "last night", "usually", "in two days", "right now", "last Monday", "every day", "Look!", "today"]
    },
    {
      id: "past-simple",
      title: "Past Simple: was, were, did",
      lead: "their parents, Mike, Kate · == at school, == at the cinema",
      layout: "row-subject",
      split: false,
      leftLabel: "was, were, did",
      rightLabel: "",
      columns: ["break the table", "buy the car", "== at school", "build the house", "== at the cinema", "bring the cake", "== in the museum", "draw the picture"],
      rows: ["their parents", "Mike", "her friend", "Mike and Kate", "our grandparents", "Kate", "your mother", "his brothers", "our sister"],
      shuffleColumns: ["== at home", "wash dishes", "== at school", "watch TV", "== at the cinema", "work in the office", "== in the museum", "play basketball"],
      altColumns: ["break the table", "buy the car", "== at school", "build the house", "== at the cinema", "bring the cake", "== in the museum", "draw the picture", "== at home", "wash dishes", "watch TV", "work in the office", "play basketball", "cook dinner", "open the window"],
      altRows: ["their parents", "Mike", "her friend", "Mike and Kate", "our grandparents", "Kate", "your mother", "his brothers", "our sister"]
    },
    {
      id: "past-tenses",
      title: "Past Tenses",
      lead: "Mary / her friends · at 5 yesterday, last week",
      layout: "pair",
      split: true,
      leftLabel: "Mary",
      rightLabel: "her friends",
      columns: ["eat bananas", "write an e-mail", "watch TV", "work at school", "drink milk", "buy food", "build the house", "swim in the river"],
      rows: ["for 3 hours by 5 yesterday", "at 5 yesterday", "by last Monday", "last week", "since 5 o'clock when Tom came", "by 5 yesterday", "when the mother phoned", "an hour ago", "all day when I came"],
      altColumns: ["eat bananas", "write an e-mail", "watch TV", "work at school", "drink milk", "buy food", "build the house", "swim in the river", "read a book", "cook dinner", "play football", "clean the room", "wash the car", "draw a picture"],
      altRows: ["for 3 hours by 5 yesterday", "at 5 yesterday", "by last Monday", "last week", "since 5 o'clock when Tom came", "by 5 yesterday", "when the mother phoned", "an hour ago", "all day when I came"]
    },
    {
      id: "present-tenses",
      title: "Present Tenses",
      lead: "Mary / her friends · now, always, just, yet",
      layout: "pair",
      split: true,
      leftLabel: "Mary",
      rightLabel: "her friends",
      columns: ["eat bananas", "write an e-mail", "watch TV", "work at school", "drink milk", "buy food", "build the house", "swim in the river"],
      rows: ["now", "always", "just", "for an hour", "often", "yet", "since Monday", "Look!", "already"],
      altColumns: ["eat bananas", "write an e-mail", "watch TV", "work at school", "drink milk", "buy food", "build the house", "swim in the river", "read a book", "cook dinner", "play football", "clean the room", "wash the car", "draw a picture"],
      altRows: ["now", "always", "just", "for an hour", "often", "yet", "since Monday", "Look!", "already", "at the moment", "usually", "never", "for two hours", "sometimes", "still", "since 2019", "Listen!", "today"]
    },
    {
      id: "there-is",
      title: "There is / There are",
      lead: "a, an, some, any · kitchen, garden, children",
      layout: "there-is",
      split: false,
      leftLabel: "There is / There are",
      rightLabel: "",
      corner: "a, an, some, any",
      columns: ["kitchen", "garden", "toilet", "house", "hall", "study", "bedroom", "bathroom"],
      rows: ["== children", "== fridge", "== Cola", "== water", "2 balloons", "== mice", "== baby", "== money", "3 lamps"],
      altColumns: ["kitchen", "garden", "toilet", "house", "hall", "study", "bedroom", "bathroom", "classroom", "park", "shop", "yard"],
      altRows: ["== children", "== fridge", "== Cola", "== water", "2 balloons", "== mice", "== baby", "== money", "3 lamps", "== apples", "== milk", "4 chairs", "== bread", "== books", "5 cups"]
    },
    {
      id: "quantifiers",
      title: "(a) little, (a) few, some, many, much",
      lead: "there is / there are · he has got",
      layout: "quantifiers",
      split: true,
      leftLabel: "there is / there are",
      rightLabel: "he has got",
      columns: ["little", "many", "a few", "a lot of", "some", "a little", "few", "much"],
      rows: ["bar of chocolate", "snow", "banana", "pencil", "piece of cheese", "juice", "olive oil", "salt", "jar of jam"],
      nounTypes: {
        "bar of chocolate": "count",
        snow: "uncount",
        banana: "count",
        pencil: "count",
        "piece of cheese": "count",
        juice: "uncount",
        "olive oil": "uncount",
        salt: "uncount",
        "jar of jam": "count",
        apple: "count",
        milk: "uncount",
        rice: "uncount",
        egg: "count",
        bread: "uncount",
        orange: "count",
        water: "uncount",
        sandwich: "count",
        butter: "uncount"
      },
      altRows: ["bar of chocolate", "snow", "banana", "pencil", "piece of cheese", "juice", "olive oil", "salt", "jar of jam", "apple", "milk", "rice", "egg", "bread", "orange", "water", "sandwich", "butter"]
    },
    {
      id: "am-is-are",
      title: "am, is, are, have got, has got",
      lead: "Tom, his friends · at home, 13 puppies",
      layout: "col-subject",
      split: false,
      leftLabel: "am, is, are, have got, has got",
      rightLabel: "",
      columns: ["Tom", "his friends", "Kate and Jane", "they", "their sisters", "Jerry", "our mother", "you"],
      rows: ["at home", "13 puppies", "twelve", "8 books", "doctors / a doctor", "50 pens", "happy", "55 cats", "ill"],
      altColumns: ["Tom", "his friends", "Kate and Jane", "they", "their sisters", "Jerry", "our mother", "you", "Mary", "the boys", "Ann", "we"],
      altRows: ["at home", "13 puppies", "twelve", "8 books", "doctors / a doctor", "50 pens", "happy", "55 cats", "ill", "at school", "10 pencils", "eleven", "tired", "a sister", "hungry"]
    },
    {
      id: "be-have-can",
      title: "be, have got, can",
      lead: "their friends, you, Mike · kind, drive a car",
      layout: "col-subject",
      split: false,
      leftLabel: "be, have got, can",
      rightLabel: "",
      columns: ["their friends", "you", "Mike", "our brothers", "Ben and John", "her father", "they", "Ann"],
      rows: ["kind", "drive a car", "a daughter", "beautiful", "many children", "draw", "tall", "14 cousins", "cook"],
      altColumns: ["their friends", "you", "Mike", "our brothers", "Ben and John", "her father", "they", "Ann", "Kate", "we", "his sister", "Tom"],
      altRows: ["kind", "drive a car", "a daughter", "beautiful", "many children", "draw", "tall", "14 cousins", "cook", "happy", "ride a bike", "a brother", "clever", "swim", "short"]
    },
    {
      id: "passive",
      title: "Passive Voice",
      lead: "flowers / decorate · Past Perfect, Future Simple",
      layout: "passive",
      split: false,
      leftLabel: "Passive Voice",
      rightLabel: "",
      columns: ["flowers / decorate", "bikes / repair", "the park / situate", "the school / build", "the flat / clean", "the car / buy", "the windows / wash", "the breakfast / cook"],
      rows: ["Past Perfect", "Pres. Contin.", "Future Simple", "Past Simple", "Future Perfect", "Present Simple", "Present Simple", "Past Contin.", "Present Perf."],
      altColumns: ["flowers / decorate", "bikes / repair", "the park / situate", "the school / build", "the flat / clean", "the car / buy", "the windows / wash", "the breakfast / cook", "the letter / write", "the room / paint", "the cake / make", "the door / open"],
      altRows: ["Past Perfect", "Pres. Contin.", "Future Simple", "Past Simple", "Future Perfect", "Present Simple", "Present Simple", "Past Contin.", "Present Perf."]
    }
  ],

  subjectPairs: [
    { left: "Mary", right: "her friends", leftNumber: "sg", rightNumber: "pl" },
    { left: "Tom", right: "the boys", leftNumber: "sg", rightNumber: "pl" },
    { left: "She", right: "They", leftNumber: "sg", rightNumber: "pl" },
    { left: "My sister", right: "My parents", leftNumber: "sg", rightNumber: "pl" },
    { left: "The cat", right: "The dogs", leftNumber: "sg", rightNumber: "pl" },
    { left: "He", right: "We", leftNumber: "sg", rightNumber: "pl" },
    { left: "Ann", right: "the girls", leftNumber: "sg", rightNumber: "pl" },
    { left: "My brother", right: "My friends", leftNumber: "sg", rightNumber: "pl" }
  ]
};
