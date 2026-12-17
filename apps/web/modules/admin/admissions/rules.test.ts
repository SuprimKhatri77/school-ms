import { expect, test } from "bun:test";
import {
  apiErrorKey,
  draftFromRound,
  draftToBody,
  errorKey,
  generalErrors,
  isDirty,
  keyErrors,
  moveItem,
  newDocumentDraft,
  newFieldDraft,
  parseOptions,
} from "./rules";

const ID_A = "0b1f6a3e-5c1d-4f7e-9a52-3c1d2b7a9e01";
const ID_B = "0b1f6a3e-5c1d-4f7e-9a52-3c1d2b7a9e02";
const ID_C = "0b1f6a3e-5c1d-4f7e-9a52-3c1d2b7a9e03";

const round = {
  fields: [
    {
      id: ID_B,
      position: 1,
      label: "Blood group",
      help: null,
      kind: "choice" as const,
      options: ["A", "B"],
      required: false,
    },
    {
      id: ID_A,
      position: 0,
      label: "Previous school",
      help: "Last one attended",
      kind: "text" as const,
      options: [],
      required: true,
    },
  ],
  documents: [
    { id: ID_C, position: 0, name: "Photo", help: null, required: true },
  ],
};

test("the saved form becomes a draft in its saved order, ids kept", () => {
  const draft = draftFromRound(round);
  expect(draft.fields.map((f) => f.id)).toEqual([ID_A, ID_B]);
  expect(draft.fields[1]?.options).toBe("A\nB");
  expect(draft.fields[0]?.help).toBe("Last one attended");
  expect(draft.documents[0]?.help).toBe("");
});

test("a draft unchanged since it was saved isn't dirty", () => {
  expect(isDirty(draftFromRound(round), draftFromRound(round))).toBe(false);
});

test("an edit, a new item, a removal or a move makes it dirty", () => {
  const saved = draftFromRound(round);

  const edited = draftFromRound(round);
  edited.fields[0]!.label = "School before";
  expect(isDirty(saved, edited)).toBe(true);

  const added = draftFromRound(round);
  added.documents.push(newDocumentDraft("new-1"));
  expect(isDirty(saved, added)).toBe(true);

  const removed = draftFromRound(round);
  removed.fields.pop();
  expect(isDirty(saved, removed)).toBe(true);

  const moved = draftFromRound(round);
  moved.fields = moveItem(moved.fields, 0, 1);
  expect(isDirty(saved, moved)).toBe(true);
});

test("spaces around text and blank lines in choices don't make it dirty", () => {
  const saved = draftFromRound(round);
  const draft = draftFromRound(round);
  draft.fields[0]!.label = "  Previous school ";
  draft.fields[1]!.options = "A\n\n B \n";
  expect(isDirty(saved, draft)).toBe(false);
});

test("choices are kept only for a choice question", () => {
  const draft = draftFromRound(round);
  draft.fields[0]!.options = "left over";
  expect(draftToBody(draft).fields[0]?.options).toBeUndefined();
  expect(draftToBody(draft).fields[1]?.options).toEqual(["A", "B"]);
});

test("the body keeps ids, drops blank help and trims text", () => {
  const draft = draftFromRound(round);
  draft.fields.push({ ...newFieldDraft("new-1"), label: " Hobby " });
  const body = draftToBody(draft);
  expect(body.fields[0]?.id).toBe(ID_A);
  expect(body.fields[1]?.help).toBeUndefined();
  expect(body.fields[2]).toMatchObject({ id: undefined, label: "Hobby" });
  expect(body.documents[0]).toMatchObject({ id: ID_C, required: true });
});

test("a new document is required until unticked", () => {
  expect(newDocumentDraft("k").required).toBe(true);
  expect(newFieldDraft("k").required).toBe(false);
});

test("choices are read one per line", () => {
  expect(parseOptions("  Red \n\nGreen\r\n")).toEqual(["Red", "Green"]);
  expect(parseOptions("")).toEqual([]);
});

test("moving stops at the ends", () => {
  expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
  expect(moveItem([1, 2, 3], 2, 1)).toEqual([1, 2, 3]);
  expect(moveItem([1, 2, 3], 1, -1)).toEqual([2, 1, 3]);
  expect(moveItem([1, 2, 3], 1, 1)).toEqual([1, 3, 2]);
});

test("error paths from the API and from the schema meet at one key", () => {
  expect(errorKey("fields[1].label")).toBe("fields.1.label");
  expect(errorKey(["documents", 0, "name"])).toBe("documents.0.name");
  expect(errorKey("fields")).toBe("fields");
  // One bad choice marks the question's choices box.
  expect(errorKey(["fields", 0, "options", 2])).toBe("fields.0.options");
  expect(errorKey("fields[3].options[1]")).toBe("fields.3.options");
  expect(apiErrorKey("fields.12.options")).toBe("fields[12].options");
});

test("row errors are kept apart from general ones", () => {
  const errors = keyErrors([
    { path: "fields[0].options", message: "A choice question needs a choice" },
    { path: ["fields"], message: "Too many questions" },
    { path: "label", message: "Label is required" },
    { path: "fields.0.options", message: "second one is ignored" },
  ]);
  expect(errors["fields.0.options"]).toBe("A choice question needs a choice");
  expect(generalErrors(errors)).toEqual([
    "Too many questions",
    "Label is required",
  ]);
});
