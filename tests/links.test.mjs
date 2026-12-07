import test from "node:test";
import assert from "node:assert/strict";
import { churchRecipient, mapLink, webLink } from "../src/lib/links";

test("a meeting link is taken out of a pasted invitation", () => {
  const pasted = "*Covenant Hour of Prayers*  Join now..  *6:00am*  https://teams.microsoft.com/l/meetup-join/19%3ameeting_x%40thread.v2/0?context=%7b%7d";
  assert.equal(webLink(pasted), "https://teams.microsoft.com/l/meetup-join/19%3ameeting_x%40thread.v2/0?context=%7b%7d");
  assert.equal(webLink(" https://zoom.us/j/1 "), "https://zoom.us/j/1");
  assert.equal(webLink("zoom.us/j/1"), "https://zoom.us/j/1");
  assert.equal(webLink("See you on Tuesday"), null);
  assert.equal(webLink(""), null);
});

test("maps use the postal address, not coordinates saved in the wrong order", () => {
  const place = { completeAddress: "PE1 2NW, Peterborough", coordinates: [52.58, -0.24] };
  assert.equal(mapLink(place), "https://maps.google.com/?q=PE1%202NW%2C%20Peterborough");
  assert.equal(mapLink({ addressLine1: "Wetland", town: "Whittlesey", postcode: "PE7 1FQ" }), "https://maps.google.com/?q=Wetland%2C%20Whittlesey%2C%20PE7%201FQ");
  assert.equal(mapLink({ coordinates: [-0.24, 52.58] }), "https://maps.google.com/?q=52.58,-0.24");
  assert.equal(mapLink({}), null);
});

test("forms skip an address that cannot receive mail and never borrow another church's", () => {
  assert.equal(churchRecipient(["prayer@church.example@x", "team@church-ch", "office@church.org.uk"]), "office@church.org.uk");
  assert.equal(churchRecipient([" team@church.org ", "office@church.org"]), "team@church.org");
  assert.equal(churchRecipient(["", null, undefined]), undefined);
});

test("screens that show the church's email use the same address as the forms", async () => {
  const fs = await import("node:fs");
  for (const screen of ["contact", "pastor", "about"]) {
    const source = fs.readFileSync(new URL(`../app/(app)/${screen}.tsx`, import.meta.url), "utf8");
    assert.match(source, /churchRecipient\(\[settings\?\.support_email, settings\?\.email\]\)/, screen);
    assert.doesNotMatch(source, /@winners/i, screen);
  }
});
