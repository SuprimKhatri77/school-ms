import { expect, test } from "bun:test";
import type { PublicField } from "@repo/types";
import {
  answerText,
  APPLICATION_STATUS_LABEL,
  checkDocumentFile,
  draftFromApplication,
  draftToBody,
  formatFileSize,
  isDirty,
} from "./rules";

const ID = (n: number) => `0b1f6a3e-5c1d-4f7e-9a52-3c1d2b7a9e0${n}`;

const field = (
  n: number,
  kind: PublicField["kind"],
  options: string[] = [],
): PublicField => ({
  id: ID(n),
  label: `Question ${n}`,
  help: null,
  kind,
  options,
  required: false,
});

const fields = [
  field(1, "text"),
  field(2, "number"),
  field(3, "yes_no"),
  field(4, "choice", ["A", "B"]),
  field(5, "date"),
];

const detail = {
  student_name: "Asha Rai",
  date_of_birth: "2015-03-02",
  guardian_name: null,
  guardian_phone: null,
  address: null,
  answers: { [ID(2)]: 12, [ID(3)]: false, [ID(1)]: "hello", [ID(9)]: "gone" },
  fields,
};

test("every status has a label", () => {
  expect(APPLICATION_STATUS_LABEL.rejected.label).toBe("Not accepted");
  expect(APPLICATION_STATUS_LABEL.accepted.tone).toBe("ok");
});

test("draftFromApplication holds answers as text and drops unknown ones", () => {
  const draft = draftFromApplication(detail);
  expect(draft.student_name).toBe("Asha Rai");
  expect(draft.guardian_name).toBe("");
  expect(draft.answers).toEqual({
    [ID(1)]: "hello",
    [ID(2)]: "12",
    [ID(3)]: "no",
  });
});

test("draftToBody trims, types answers and leaves blank answers and date out", () => {
  const body = draftToBody(
    {
      student_name: "  Asha  ",
      date_of_birth: "",
      guardian_name: "",
      guardian_phone: " 98 ",
      address: "",
      answers: {
        [ID(1)]: "  hi ",
        [ID(2)]: "3.5",
        [ID(3)]: "yes",
        [ID(4)]: "",
        [ID(9)]: "unknown field",
      },
    },
    fields,
  );
  expect(body).toEqual({
    student_name: "Asha",
    date_of_birth: undefined,
    guardian_name: "",
    guardian_phone: "98",
    address: "",
    answers: { [ID(1)]: "hi", [ID(2)]: 3.5, [ID(3)]: true },
  });
});

test("draftToBody sends a non-number as typed, and no as false", () => {
  const body = draftToBody(
    {
      ...draftFromApplication(detail),
      answers: { [ID(2)]: "12abc", [ID(3)]: "no" },
    },
    fields,
  );
  expect(body.answers).toEqual({ [ID(2)]: "12abc", [ID(3)]: false });
});

test("isDirty ignores spacing and unknown answers, sees real changes", () => {
  const saved = draftFromApplication(detail);
  expect(isDirty(saved, saved, fields)).toBe(false);
  expect(isDirty(saved, { ...saved, student_name: "Asha Rai " }, fields)).toBe(
    false,
  );
  expect(isDirty(saved, { ...saved, student_name: "Asha" }, fields)).toBe(true);
  expect(
    isDirty(
      saved,
      { ...saved, answers: { ...saved.answers, [ID(3)]: "yes" } },
      fields,
    ),
  ).toBe(true);
});

test("answerText", () => {
  expect(answerText({ kind: "yes_no" }, true)).toBe("Yes");
  expect(answerText({ kind: "yes_no" }, false)).toBe("No");
  expect(answerText({ kind: "number" }, 12)).toBe("12");
  expect(answerText({ kind: "text" }, undefined)).toBe("");
  expect(answerText({ kind: "date" }, "2020-01-02")).toBe("2020-01-02");
});

test("formatFileSize uses 1024 steps", () => {
  expect(formatFileSize(820)).toBe("820 B");
  expect(formatFileSize(48 * 1024)).toBe("48 KB");
  expect(formatFileSize(1.2 * 1024 * 1024)).toBe("1.2 MB");
  expect(formatFileSize(5 * 1024 * 1024)).toBe("5.0 MB");
});

test("checkDocumentFile refuses empty, big and unknown files", () => {
  const pdf = { size: 100, type: "application/pdf", name: "a.pdf" };
  expect(checkDocumentFile(pdf)).toBeNull();
  expect(checkDocumentFile({ ...pdf, size: 0 })).toBe("The file is empty");
  expect(checkDocumentFile({ ...pdf, size: 5 * 1024 * 1024 + 1 })).toBe(
    "The file is over 5 MB",
  );
  expect(checkDocumentFile({ ...pdf, size: 5 * 1024 * 1024 })).toBeNull();
  expect(
    checkDocumentFile({ size: 5, type: "text/plain", name: "a.txt" }),
  ).toBe("Upload a PDF, JPEG, PNG or WebP file");
});

test("checkDocumentFile goes by the extension when the type is missing", () => {
  expect(checkDocumentFile({ size: 5, type: "", name: "Scan.JPG" })).toBeNull();
  expect(checkDocumentFile({ size: 5, type: "", name: "scan" })).toBe(
    "Upload a PDF, JPEG, PNG or WebP file",
  );
});
