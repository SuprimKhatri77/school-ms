/**
 * The public website's text, one typed object per school.
 *
 * Filled in for each school when it's set up; the school's name, address,
 * phone and email come from the institution settings, not from here. Dates
 * are Gregorian ISO strings ("2026-12-17"); the pages show them in the
 * institution's calendar. Admin editing of this text comes later.
 */

export type Highlight = { label: string; value: string };

export type Programme = {
  level: string;
  grades: string;
  summary: string;
};

export type NoticeCategory = "Notice" | "Event";

export type Notice = {
  /** The page address: /notices/<slug>. Lowercase, hyphens. */
  slug: string;
  title: string;
  /** The day it was published. */
  date: string;
  category: NoticeCategory;
  /** One paragraph per entry. */
  body: string[];
  /** Events only: the day it happens, a time of day and where. */
  eventDate?: string;
  time?: string;
  place?: string;
};

export type KeyDate = { label: string; date: string };

export type SiteContent = {
  tagline: string;
  /** Two or three sentences for the home page. */
  intro: string;
  highlights: Highlight[];
  about: {
    /** One paragraph per entry. */
    history: string[];
    principal: { name: string; title: string; message: string[] };
    values: { title: string; text: string }[];
  };
  academics: {
    intro: string;
    programmes: Programme[];
    subjects: { group: string; items: string[] }[];
  };
  admissions: {
    intro: string;
    steps: { title: string; text: string }[];
    documents: string[];
    keyDates: KeyDate[];
    feeNote: string;
  };
  notices: Notice[];
  contact: {
    officeHours: { days: string; hours: string }[];
    /** What to search for in the map link. Empty: the institution address. */
    mapQuery: string;
  };
};

export const siteContent: SiteContent = {
  tagline: "A day school for grades 1 to 12 in the heart of the valley.",
  intro:
    "We teach children from the first grade to the Grade 12 board examinations. Classes are small, teachers know every student by name, and families are kept informed through regular meetings and notices.",
  highlights: [
    { label: "Founded", value: "2052 BS (1995)" },
    { label: "Grades", value: "1 to 12" },
    { label: "Students per teacher", value: "18 to 1" },
    { label: "Grade 12 pass rate, 2082", value: "96%" },
  ],
  about: {
    history: [
      "The school opened in 2052 BS with two classrooms and forty students, started by a group of local teachers who wanted a school close to home that did not rely on rote learning.",
      "Over the years it grew one grade at a time. The secondary block was added in 2064 BS, the science laboratories in 2071 BS, and Grade 11 and 12 began in 2076 BS. Many of today's teachers studied here themselves.",
      "We follow the national curriculum and prepare students for the SEE and Grade 12 examinations, and we keep time for reading, sport and music in every week's timetable.",
    ],
    principal: {
      name: "Mrs. Sunita Sharma",
      title: "Principal",
      message: [
        "A school is a place where children should feel safe enough to ask questions and be wrong in front of others. Everything else we do builds on that.",
        "I invite parents to visit, sit in a class and talk with the teachers. We learn most about a child when the school and the family speak to each other often.",
      ],
    },
    values: [
      {
        title: "Understanding before marks",
        text: "Teachers explain the reasoning, and ask students to explain it back, before a topic is tested.",
      },
      {
        title: "Respect for everyone",
        text: "Students, staff and visitors are treated politely, and bullying is dealt with quickly and openly.",
      },
      {
        title: "Honest reporting",
        text: "Parents get clear progress reports each term, including the things a child finds difficult.",
      },
      {
        title: "Care for the community",
        text: "Every class takes part in a clean-up, a visit or a service project each year.",
      },
    ],
  },
  academics: {
    intro:
      "Each level builds on the one before it. Students are placed in sections of about thirty, with a class teacher who stays with them through the year.",
    programmes: [
      {
        level: "Primary",
        grades: "Grades 1 to 5",
        summary:
          "Reading, writing and number sense, with Nepali, English, mathematics, science and social studies taught by the class teacher.",
      },
      {
        level: "Lower secondary",
        grades: "Grades 6 to 8",
        summary:
          "Separate subject teachers begin. Students start laboratory work in science and computer lessons each week.",
      },
      {
        level: "Secondary",
        grades: "Grades 9 and 10",
        summary:
          "Preparation for the SEE examination, with extra practice sessions and regular mock tests.",
      },
      {
        level: "Higher secondary",
        grades: "Grades 11 and 12",
        summary:
          "Science and management streams, leading to the Grade 12 board examination.",
      },
    ],
    subjects: [
      {
        group: "Grades 1 to 10",
        items: [
          "Nepali",
          "English",
          "Mathematics",
          "Science",
          "Social studies",
          "Computer",
          "Health and physical education",
          "Moral education",
        ],
      },
      {
        group: "Science stream, Grades 11 and 12",
        items: [
          "Physics",
          "Chemistry",
          "Biology or Computer science",
          "Mathematics",
          "English",
          "Nepali",
        ],
      },
      {
        group: "Management stream, Grades 11 and 12",
        items: [
          "Accountancy",
          "Economics",
          "Business studies",
          "Marketing",
          "English",
          "Nepali",
        ],
      },
    ],
  },
  admissions: {
    intro:
      "Admissions open each year after the SEE results. Seats are limited in every grade, so we ask families to apply early.",
    steps: [
      {
        title: "Collect the application form",
        text: "Take the form from the school office, or ask for it by phone or email.",
      },
      {
        title: "Submit the form with documents",
        text: "Return it to the office with the documents listed below and the application fee.",
      },
      {
        title: "Entrance test and conversation",
        text: "Students from Grade 2 upwards sit a short written test. The principal meets each family briefly.",
      },
      {
        title: "Result and enrolment",
        text: "Selected students are listed on the notice board and on the Notices page. Enrolment is complete when the fees are paid.",
      },
    ],
    documents: [
      "Birth certificate or citizenship copy",
      "Mark sheet or transfer certificate from the previous school",
      "Two recent passport-size photographs",
      "Parent or guardian's citizenship copy",
      "SEE grade sheet, for Grade 11 applicants",
    ],
    keyDates: [
      { label: "Application forms available", date: "2026-12-01" },
      { label: "Entrance test", date: "2027-01-11" },
      { label: "Results announced", date: "2027-01-20" },
      { label: "Enrolment closes", date: "2027-02-05" },
      { label: "New session begins", date: "2027-04-14" },
    ],
    feeNote:
      "The fee list for each grade is available at the school office and is explained at the family meeting. Families who need help with fees can speak to the principal in confidence.",
  },
  notices: [
    {
      slug: "annual-day-2083",
      title: "Annual day programme",
      date: "2026-12-14",
      category: "Event",
      eventDate: "2027-01-09",
      time: "10:00",
      place: "School ground",
      body: [
        "The annual day will be held on the school ground. Students from every grade will take part in songs, dances, a short play and the sports prize-giving.",
        "Parents and guardians are warmly invited. Please be seated by 9:45 am. Students should wear their house colours.",
      ],
    },
    {
      slug: "parent-teacher-meeting-poush",
      title: "Parent-teacher meeting for Grades 6 to 10",
      date: "2026-12-12",
      category: "Event",
      eventDate: "2026-12-26",
      time: "11:00",
      place: "Classrooms of each section",
      body: [
        "Class teachers will share the first terminal results and talk with each family about progress and attendance.",
        "Please bring the student's diary. If you cannot attend, tell the class teacher in advance so another time can be arranged.",
      ],
    },
    {
      slug: "winter-timetable",
      title: "Winter timetable from Poush 5",
      date: "2026-12-10",
      category: "Notice",
      body: [
        "From 5 Poush the school day runs from 10:00 am to 3:30 pm. Grade 11 and 12 classes begin at 9:30 am.",
        "Students are asked to wear the winter uniform. Warm plain sweaters in the school colours are allowed.",
      ],
    },
    {
      slug: "admission-forms-open",
      title: "Admission forms are available",
      date: "2026-12-01",
      category: "Notice",
      body: [
        "Application forms for the next session are available at the school office on working days.",
        "The entrance test for Grades 2 to 10 is on 11 January 2027. See the Admissions page for the full list of dates and documents.",
      ],
    },
    {
      slug: "terminal-exam-results",
      title: "First terminal examination results",
      date: "2026-11-28",
      category: "Notice",
      body: [
        "Results of the first terminal examination were handed to class teachers on Friday. Students will receive their mark sheets in class.",
        "Parents who want to review an answer sheet can request it from the examination office within one week.",
      ],
    },
    {
      slug: "science-fair-2083",
      title: "Inter-class science fair",
      date: "2026-11-05",
      category: "Event",
      eventDate: "2026-11-20",
      time: "11:00",
      place: "Science block",
      body: [
        "Students from Grades 6 to 10 showed working models and experiments. Judges from a nearby campus chose the best project in each grade.",
        "Thank you to the parents who visited and to the teachers who guided the teams.",
      ],
    },
    {
      slug: "tihar-holidays",
      title: "Tihar holidays",
      date: "2026-10-25",
      category: "Notice",
      body: [
        "The school will remain closed for the Tihar holidays and reopens on the first working day after Bhai Tika.",
        "Holiday homework for every grade has been written in the student diaries.",
      ],
    },
  ],
  contact: {
    officeHours: [
      { days: "Sunday to Thursday", hours: "9:30 am to 4:00 pm" },
      { days: "Friday", hours: "9:30 am to 2:00 pm" },
      { days: "Saturday and public holidays", hours: "Closed" },
    ],
    mapQuery: "",
  },
};
