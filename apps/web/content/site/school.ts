import { PHOTOS } from "./photos";
import type { Photo } from "./types";

/** One dated entry in the admissions list on the home page. */
export type AdmissionDate = {
  date: string;
  until?: string;
  when: string;
  title: string;
  text: string;
  need?: string[];
};

/**
 * The school's own facts, used across the site: the home page, the footer,
 * the contact page. Everything here is sample content for BMC School, to be
 * replaced by the school's own when a school is set up.
 */
export const SCHOOL = {
  /** The school's motto. The home page opens with it, set large in the sky. */
  statement: "Education for excellence.",
  /** The facts under the motto, as a quiet row. */
  heroFacts: [
    "BMC School, Budhanilkantha",
    "Nursery to Grade 12",
    "Since 2056 BS",
  ],
  /** Two or three sentences about the school, for search results. */
  intro:
    "BMC School is a private, co-educational, English-medium day school below Shivapuri hill in Budhanilkantha, Kathmandu. It has taught children from Nursery to Grade 12 since 2056 BS. Classes have at most 32 students, and families hear from us after every terminal exam.",
  founded: "2056 BS",
  /** One line for the foot of every page. */
  affiliation: "Affiliated to the National Examinations Board",
  /** The home page opens on this photo, with the statement set in its sky. */
  heroPhoto: { ...PHOTOS.valley, position: "50% 8%" } as Photo,
  /** One line under the statement on the home page. */
  heroLead:
    "1,280 students, 76 teachers and sections of at most 32. A class teacher stays with each class for the whole year.",
  /**
   * The admission dates, oldest first, for the dated list on the home page.
   * `date` and `until` are Gregorian (ISO) so the page can tell which have
   * passed; `when` is how the school writes the date.
   */
  admissionDates: [
    {
      date: "2026-12-16",
      until: "2027-02-06",
      when: "1 Poush to 23 Magh",
      title: "Apply online",
      text: "About ten minutes on a phone. You get an email with the application number, or you can collect a paper form from the admissions office.",
      need: [
        "Birth certificate (a photo is fine)",
        "Last report card, from Grade 2 up",
        "A recent passport photo",
      ],
    },
    {
      date: "2027-01-11",
      when: "27 Poush, 10:00",
      title: "Entrance test and interviews",
      text: "Grades 2 to 9 sit a 90-minute test in English, mathematics and Nepali. Nursery to Grade 1 come in to play with a teacher while we meet the family.",
      need: [
        "The admit card from your email",
        "A pencil and a pen",
        "Arrive by 9:30",
      ],
    },
    {
      date: "2027-01-20",
      when: "6 Magh",
      title: "Results",
      text: "Posted on the notices page and sent by email. We also phone the families of selected students.",
    },
    {
      date: "2027-02-06",
      when: "23 Magh",
      title: "Last day to enrol",
      text: "Pay the admission fee at the office or by bank transfer, and show the original documents.",
      need: [
        "Original birth certificate",
        "Transfer certificate from the last school",
      ],
    },
    {
      date: "2027-04-14",
      when: "1 Baisakh 2084",
      title: "First day of school",
      text: "Assembly at 9:45, then a short first day. Uniform and books are sold at the school store from the start of Baisakh.",
    },
  ] as AdmissionDate[],
  /** What families can count on, written as promises. */
  promises: [
    {
      title: "Your child will be known",
      text: "Each section has at most 32 students, 24 in pre-primary. The class teacher is the first person you talk to.",
    },
    {
      title: "You will hear from us",
      text: "A report card after every terminal exam, a meeting with the class teacher, and notices on this site and by email.",
    },
    {
      title: "Understanding comes before marks",
      text: "Teachers explain the reasoning and ask students to explain it back before a topic is tested.",
    },
    {
      title: "There is time for more than exams",
      text: "Clubs meet every Friday, and sport, music and library periods stay in the timetable when exams come near.",
    },
  ],
  results: [
    { value: "3.24", label: "Average GPA in the SEE, 2082 (118 students)" },
    { value: "100%", label: "Passed the SEE, 2082. 44 students got an A+ GPA" },
    { value: "96%", label: "Passed the NEB Grade 12 exam, 2082 (92 students)" },
  ],
  /** The campus, for the bento on the home page: one cell each. */
  campus: {
    library: {
      figure: "14,000",
      unit: "books in the library",
      text: "A reading room for 70, open until 4:00 pm. Every class has a library period each week.",
    },
    labs: {
      figure: "3",
      unit: "science labs",
      text: "Used every week from Grade 6.",
      subjects: ["Physics", "Chemistry", "Biology"],
    },
    hall: {
      figure: "500",
      unit: "seats in the hall",
      text: "For assembly, the annual day and exams.",
    },
    computers: {
      figure: "64",
      unit: "computers in two labs",
      text: "Lessons from Nursery. Coding club meets on Fridays.",
    },
    grounds: {
      title: "Room to play",
      text: "A football ground, basketball and volleyball courts, and a table-tennis room.",
    },
    buses: {
      figure: "9",
      unit: "buses on 6 routes",
      text: "Each with a driver, a woman helper and GPS tracking.",
      stops: [
        "Maharajgunj",
        "Chabahil",
        "Gongabu",
        "Tokha",
        "Kapan",
        "Golfutar",
      ],
    },
  },
  /** What parents and students say. Sample quotes, to be replaced by the school's own. */
  voices: [
    {
      text: "Our daughter's class teacher noticed she was struggling with fractions before we did, and phoned us the same week.",
      name: "Parent of a Grade 4 student",
    },
    {
      text: "The report card is honest. It tells us what our son finds hard, not only his marks, and the teacher explains it at the meeting.",
      name: "Parent of a Grade 8 student",
    },
    {
      text: "I joined in Grade 11 for science. The labs were open whenever we needed them, and the teachers stayed after class before the board exams.",
      name: "Former student, class of 2082",
    },
  ],
  figures: [
    {
      value: "1,280",
      label: "Students from Nursery to Grade 12, in the 2083 school year",
    },
    { value: "17 to 1", label: "Students for each teacher, with 76 teachers" },
    {
      value: "96%",
      label: "Grade 12 students who passed the NEB exam in 2082",
    },
    {
      value: "27",
      label: "Years since the school opened with 46 children in a rented house",
    },
  ],
  principal: {
    name: "Sunita Sharma",
    role: "Principal",
    since: "2071 BS",
    /** The short version for the home page. */
    quote:
      "A school is a place where children should feel safe enough to ask questions and be wrong in front of others. Everything else we do builds on that.",
  },
  /** The four stages, for the home page and the Academics overview. */
  stages: [
    {
      title: "Pre-primary and primary",
      grades: "Nursery to Grade 5",
      href: "/academics/primary",
      text: "Reading, writing and number sense, taught by a class teacher who sees each child every day.",
      photo: PHOTOS.pencils as Photo,
    },
    {
      title: "Lower secondary",
      grades: "Grades 6 to 8",
      href: "/academics/lower-secondary",
      text: "Subject teachers take over. Weekly lab work and computer lessons begin.",
      photo: PHOTOS.lab as Photo,
    },
    {
      title: "Secondary",
      grades: "Grades 9 and 10",
      href: "/academics/secondary",
      text: "Two years of preparation for the SEE, with monthly unit tests and a pre-board exam.",
      photo: PHOTOS.blackboard as Photo,
    },
    {
      title: "Higher secondary",
      grades: "Grades 11 and 12",
      href: "/academics/plus-two",
      text: "Science and Management streams, leading to the NEB Grade 12 exam.",
      photo: PHOTOS.books as Photo,
    },
  ],
  /** Life at school on the home page: each links to its page. */
  life: [
    {
      title: "Clubs",
      text: "Ten clubs, from science and coding to Scouts and chess, meet every Friday.",
      href: "/student-life/clubs",
      photo: PHOTOS.writing as Photo,
    },
    {
      title: "Sport",
      text: "Football, basketball, volleyball, table tennis, athletics and taekwondo, with sports week in Mangsir.",
      href: "/student-life/sports",
      photo: PHOTOS.football as Photo,
    },
    {
      title: "Music and art",
      text: "Madal, guitar, harmonium and choir, art and craft, and the annual day on stage.",
      href: "/student-life/arts",
      photo: PHOTOS.pencils as Photo,
    },
  ],
  contact: {
    /** What to search for on the map. Empty: the institution's address. */
    mapQuery: "",
    officeHours: [
      { days: "Sunday to Thursday", hours: "9:00 am to 4:00 pm" },
      { days: "Friday", hours: "9:00 am to 1:30 pm" },
      { days: "Saturday and public holidays", hours: "Closed" },
    ],
    /** Offices people ask for by name, with their own numbers. */
    offices: [
      {
        name: "Main office",
        text: "Leave, certificates, lost property and meeting the principal.",
        phone: "01-4372410",
        email: "office@bmcschool.edu.np",
      },
      {
        name: "Admissions",
        text: "Forms, tests, visits and seats for the coming session.",
        phone: "01-4372412",
        email: "admissions@bmcschool.edu.np",
      },
      {
        name: "Accounts and fees",
        text: "Tuition, receipts, discounts and refunds.",
        phone: "01-4372413",
        email: "accounts@bmcschool.edu.np",
      },
      {
        name: "Transport",
        text: "Bus stops, routes and pick-up times.",
        phone: "985-1023456",
        email: "",
      },
    ],
  },
  social: [
    { label: "Facebook", href: "https://www.facebook.com/" },
    { label: "YouTube", href: "https://www.youtube.com/" },
    { label: "Instagram", href: "https://www.instagram.com/" },
  ],
} as const;
