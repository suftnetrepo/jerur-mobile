/** Hymn display-title formatting (scripts/lib/hymn-title.mjs). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { formatHymnTitle as f } from "../scripts/lib/hymn-title.mjs";

test("titles written in capitals become title case", () => {
  assert.equal(f("AWESOME GOD"), "Awesome God");
  assert.equal(f("AND CAN IT BE"), "And Can It Be");
  assert.equal(f("WHAT A FRIEND WE HAVE IN JESUS"), "What a Friend We Have in Jesus");
  assert.equal(f("THERE IS A FOUNTAIN"), "There Is a Fountain");
  assert.equal(f("LIFT ME UP"), "Lift Me Up");
});

test("small words are lowercase except first, last and after a break", () => {
  assert.equal(f("Glory To His Name"), "Glory to His Name");
  assert.equal(f("Lift Your Voice In Praise"), "Lift Your Voice in Praise");
  assert.equal(f("THE LORD REIGNS"), "The Lord Reigns");
  assert.equal(f("WHO WILL GO FOR"), "Who Will Go For");
  assert.equal(f("JESUS: THE LIGHT OF THE WORLD"), "Jesus: The Light of the World");
  assert.equal(f("SAVED BY GRACE - A NEW SONG"), "Saved by Grace - A New Song");
  assert.equal(f("HALLELUJAH! THE LORD IS RISEN"), "Hallelujah! The Lord Is Risen");
});

test("lowercase and mixed-case sources are normalised the same way", () => {
  assert.equal(f("amazing grace"), "Amazing Grace");
  assert.equal(f("amazing GRACE of GOD"), "Amazing GRACE of GOD", "mostly-lowercase title: capitals read as deliberate");
  assert.equal(f("Amazing Grace"), "Amazing Grace");
  assert.equal(f("Sing and Rejoice in the Savior's Birth"), "Sing and Rejoice in the Savior's Birth");
});

test("punctuation, apostrophes, hyphens and spacing are kept", () => {
  assert.equal(f("BE HOLY, FOR I AM HOLY"), "Be Holy, for I Am Holy");
  assert.equal(f("I'M SO GLAD"), "I'm So Glad");
  assert.equal(f("O'ER THE HILLS"), "O'er the Hills");
  assert.equal(f('"FOLLOW ME"'), '"Follow Me"');
  assert.equal(f("WHERE ARE YOU GOING?"), "Where Are You Going?");
  assert.equal(f("  HOLY   GROUND "), "Holy Ground");
  assert.equal(f("EVER-LIVING GOD"), "Ever-Living God");
});

test("I, O, Roman numerals, acronyms and spelled-out letters keep their capitals", () => {
  assert.equal(f("O FOR A THOUSAND TONGUES TO SING"), "O for a Thousand Tongues to Sing");
  assert.equal(f("i will praise"), "I Will Praise");
  assert.equal(f("PSALM 23"), "Psalm 23");
  assert.equal(f("HYMN OF PRAISE II"), "Hymn of Praise II");
  assert.equal(f("THOUGHTS OF HOME-LR"), "Thoughts of Home-LR");
  assert.equal(f("THE B-I-B-L-E"), "The B-I-B-L-E");
});

test("deliberate capitals in mixed-case titles are kept", () => {
  assert.equal(f("You Never Mentioned HimTo Me"), "You Never Mentioned HimTo Me");
  assert.equal(f("Praise the LORD of Hosts"), "Praise the LORD of Hosts");
});

test("accented and Spanish titles", () => {
  assert.equal(f("GLORIFICAREMOS AL SEñOR"), "Glorificaremos al Señor");
  assert.equal(f("ROCA DE LA ETERNIDAD"), "Roca de la Eternidad");
  assert.equal(f("JESÚS ES TODO PARA MÍ"), "Jesús Es Todo Para Mí");
});

test("only letter case ever changes, and formatting is stable", () => {
  for (const title of ["IN MY LIFE, LORD, BE GLORIFIED", "o come, all ye faithful", "THE B-I-B-L-E", "SEÑOR JESÚS, LA LUZ DEL SOL SE FUE"]) {
    const once = f(title);
    assert.equal(once.toLowerCase(), title.toLowerCase());
    assert.equal(f(once), once, "idempotent");
  }
  assert.equal(f(""), "");
});
