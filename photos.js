// Andy's photo album, in groups.
// The page cycles through the groups, showing each group's FIRST photo (its cover).
// Hovering over the photo and scrolling flips through that group.
// To change a group's cover, move that photo to the top of its list.
// focus: which part of the photo to keep when it's cropped to fit the frame
//        ("50% 50%" is the middle; only matters for wide photos).
(function () {
  function p(n, alt, focus) { return { src: "photos/p" + (n < 10 ? "0" : "") + n + ".jpg", alt: alt, focus: focus }; }
  window.ALBUM = [
    { name: "Me", photos: [
      p(7, "Andy walking on a shaded forest path"),
      p(1, "Andy holding a rotisserie chicken at Costco"),
      p(24, "Andy by a brick wall covered in roses"),
      p(6, "Andy leaning on a stone railing by a canal"),
      p(8, "Andy in a Valentine's photo frame at Jollibee"),
      p(29, "Andy giving a thumbs up in an EEG cap"),
      p(33, "Andy giving a thumbs up on a video call"),
      p(27, "Andy on a boat looking at a city skyline at dusk")
    ]},
    { name: "Cat", photos: [
      p(28, "A cat asleep in someone's arms", "65% 50%"),
      p(19, "A tabby cat with its paws crossed, looking at the camera"),
      p(11, "A tabby cat lying on a desk"),
      p(14, "A tabby cat resting on a lap", "25% 50%"),
      p(36, "A cat stretched out on an office chair"),
      p(13, "Andy pouting beside the cat"),
      p(20, "Andy yawning next to the cat"),
      p(43, "Andy hugging the cat", "58% 50%")
    ]},
    { name: "Nature", photos: [
      p(40, "Condo towers reflected in a pond at night"),
      p(26, "The sun setting over a lake behind a tree"),
      p(9, "Clouds over a parking lot at sunset"),
      p(12, "Pink sunset clouds over a quiet street"),
      p(32, "Sunset at the end of a tree-lined street"),
      p(41, "Sunset through the trees by the water"),
      p(42, "Sunset clouds reflected in a puddle", "45% 50%"),
      p(37, "A person holding a small white dog under cherry blossoms"),
      p(23, "An old street of wooden houses at dusk"),
      p(25, "A wall with Fuzhou painted in large blue characters"),
      p(55, "A person standing with arms out on an empty road at sunset"),
      p(56, "The sun setting behind buildings and a crane")
    ]},
    { name: "Loved ones", photos: [
      p(31, "Friends around a birthday cake"),
      p(5, "Andy on friends' shoulders on a beach at night", "53% 50%"),
      p(15, "Andy and friends at graduation", "57% 50%"),
      p(30, "Friends sharing dinner at a kitchen table"),
      p(34, "Andy and a friend dressed up"),
      p(39, "Friends roasting marshmallows around a fire pit"),
      p(2, "Andy with a choir member in a church at Christmas"),
      p(17, "Two young children on an airport tarmac", "42% 50%"),
      p(38, "Andy ironing next to a bouquet of flowers"),
      p(51, "Andy and a friend at a home-cooked dinner"),
      p(58, "Two friends waving over desserts at a café"),
      p(49, "A friend with a tray of skewers at a restaurant")
    ]},
    { name: "Food", photos: [
      p(22, "A matcha latte beside a laptop at a café"),
      p(21, "A matcha parfait"),
      p(10, "Matcha drinks and a bowl of beef pho"),
      p(35, "A pan of noodles in spicy broth"),
      p(45, "Fried chicken and salad by a harbour window"),
      p(46, "A takeout salad on a ferry"),
      p(47, "A table grill with meat and mushrooms"),
      p(48, "A plate of Portuguese egg tarts"),
      p(50, "Tarts held up on a bus"),
      p(52, "A plate of salmon sushi"),
      p(53, "Wagyu and sides at a Japanese barbecue"),
      p(54, "Two milk teas in a mall"),
      p(57, "A matcha latte, coffee and French toast at a café")
    ]}
  ];
})();
