import { PHOTOS } from "../photos";
import type { Block, Page } from "../types";

/** The Sunday to Thursday timetable shared by Grades 1 to 12. */
function schoolDay(lastRow = "School ends; buses leave"): Block {
  return {
    kind: "table",
    heading: "A typical day",
    columns: ["Time", "What happens"],
    rows: [
      ["9:30 am", "Assembly on the ground or in the hall"],
      ["9:45 am", "Periods one to three"],
      ["11:45 am", "Break and snack"],
      ["12:10 pm", "Period four"],
      ["12:50 pm", "Lunch"],
      ["1:30 pm", "Periods five to seven"],
      ["3:30 pm", "Tidy-up and diary"],
      ["3:45 pm", lastRow],
    ],
    note: "Sunday to Thursday. On Fridays school ends at 1:30 pm, after three periods and the Friday clubs.",
  };
}

export const ACADEMICS_PAGES: Record<string, Page> = {
  "/academics": {
    title: "Academics",
    navTitle: "Overview",
    lead: "Five stages from Nursery to the NEB Grade 12 exam, each led by its own coordinator. We follow the national curriculum.",
    photo: PHOTOS.blackboard,
    blocks: [
      {
        kind: "list",
        heading: "The five stages",
        style: "points",
        items: [
          {
            title: "Pre-primary: Nursery, LKG and UKG",
            text: "Play, stories, early letters and numbers, from 9:30 am to 1:30 pm. Sections of 24, led by Anjana Shrestha.",
          },
          {
            title: "Primary, Grades 1 to 5",
            text: "Reading, writing and number sense, taught mostly by one class teacher. Coordinator: Bikash Thapa.",
          },
          {
            title: "Lower secondary, Grades 6 to 8",
            text: "Subject teachers take over. Weekly lab work and computer lessons.",
          },
          {
            title: "Secondary, Grades 9 and 10",
            text: "Two years of preparation for the SEE. Coordinator: Mina Gurung.",
          },
          {
            title: "Higher secondary, Grades 11 and 12",
            text: "Science and Management streams, leading to the NEB Grade 12 exam. Coordinator: Dipendra Karki.",
          },
        ],
      },
      {
        kind: "prose",
        heading: "The curriculum",
        paragraphs: [
          "We follow the national curriculum of the Curriculum Development Centre (CDC) from Nursery to Grade 10. We teach in English, and Nepali is taught as a subject in every grade. The school is affiliated to the National Examinations Board (NEB) for Grades 11 and 12.",
          "The national syllabus decides what is taught. We decide how much time each topic gets and how it is explained. Teachers add reading time, lab work, project work and a weekly lesson of music or art.",
        ],
      },
      {
        kind: "figures",
        heading: "In the classroom",
        items: [
          { value: "76", label: "Teachers" },
          { value: "17 to 1", label: "Students for each teacher" },
          {
            value: "32",
            label: "Most students in a section (24 in pre-primary)",
          },
          {
            value: "38",
            label: "Periods of 40 minutes each week, Grades 1 to 10",
          },
        ],
      },
      {
        kind: "table",
        heading: "The school year",
        intro:
          "The year begins in Baisakh. There are two terminal exams and a final exam.",
        columns: ["Term", "Months", "Ends with"],
        rows: [
          ["First", "Baisakh to Asar", "First terminal exam, in Asar"],
          ["Second", "Shrawan to Mangsir", "Second terminal exam, in Mangsir"],
          ["Third", "Poush to Chaitra", "Final exam, in Chaitra"],
        ],
        note: "Dashain and Tihar take about three weeks in Asoj and Kartik, and the winter break about two weeks in Poush and Magh. Exact dates are on the calendar page.",
      },
      {
        kind: "list",
        heading: "Look at each stage",
        style: "points",
        items: [
          {
            title: "Primary",
            href: "/academics/primary",
            text: "Pre-primary, subjects, weekly periods and a typical day for Nursery to Grade 5.",
          },
          {
            title: "Lower secondary",
            href: "/academics/lower-secondary",
            text: "Grades 6 to 8, with the lab and computer lessons.",
          },
          {
            title: "Secondary",
            href: "/academics/secondary",
            text: "SEE preparation for Grades 9 and 10.",
          },
          {
            title: "Grades 11 and 12",
            href: "/academics/plus-two",
            text: "Compare the Science and Management streams.",
          },
          {
            title: "Assessment",
            href: "/academics/assessment",
            text: "How exams, continuous assessment and report cards work.",
          },
          {
            title: "Results",
            href: "/academics/results",
            text: "SEE and NEB results for the last three years.",
          },
        ],
      },
    ],
  },

  "/academics/primary": {
    title: "Pre-primary and primary",
    navTitle: "Primary",
    lead: "Children from Nursery to Grade 5 learn to read, write and handle numbers with a class teacher who sees them every day.",
    photo: PHOTOS.pencils,
    blocks: [
      {
        kind: "stage",
        chip: "Nursery to Grade 5",
        heading: "A class teacher who sees them every day",
        text: "Pre-primary runs from 9:30 am to 1:30 pm. From Grade 1 the class teacher teaches most subjects, so one adult sees how a child is doing across the whole day.",
        questions: [
          {
            question: "How big is a section?",
            answer:
              "At most 24 children in pre-primary, with a teacher and an assistant, and at most 32 from Grade 1.",
          },
          {
            question: "When do written exams start?",
            answer:
              "Grades 1 to 3 have continuous assessment and no terminal paper. From Grade 4 there are monthly unit tests and written terminal exams.",
          },
        ],
        link: { href: "/admissions/how-to-apply", label: "How to apply" },
        cards: [
          {
            label: "In each pre-primary section",
            value: "24",
            unit: "children at most",
            note: "With a teacher and an assistant.",
          },
          {
            label: "Subjects in Grades 1 to 5",
            tags: [
              "Nepali",
              "English",
              "Mathematics",
              "Science",
              "Social studies",
              "Computer",
              "Art and music",
            ],
          },
          { label: "Library periods", value: "2", unit: "each week" },
        ],
      },
      {
        kind: "prose",
        heading: "Before Grade 1: Nursery, LKG and UKG",
        paragraphs: [
          "Pre-primary runs from 9:30 am to 1:30 pm. Each section has at most 24 children, a teacher and an assistant. Mornings are for stories, songs, play, drawing and early work with letters and numbers. Children have a snack and lunch from home or the canteen.",
          "Children start writing in UKG, once they can hold a pencil and recognise their own name. Anjana Shrestha, the pre-primary coordinator, meets each family before the child starts and again each term.",
        ],
      },
      {
        kind: "prose",
        heading: "What we teach, Grades 1 to 5",
        paragraphs: [
          "Nepali, English and mathematics take up almost half the week. In Grades 1 and 2 most of that time is spent on reading aloud, phonics, number games and handwriting. By Grade 5 students write a page of connected text in both languages and solve problems with fractions and decimals.",
          "Science, social studies, computer, health and physical education, moral education, art and music complete the timetable. Every class has two library periods a week where children choose a book and read quietly.",
        ],
      },
      {
        kind: "table",
        heading: "Subjects and periods, Grades 1 to 5",
        columns: ["Subject", "Periods per week"],
        rows: [
          ["Nepali", "6"],
          ["English", "6"],
          ["Mathematics", "6"],
          ["Science", "4"],
          ["Social studies", "4"],
          ["Computer", "2"],
          ["Health and physical education", "3"],
          ["Moral education", "2"],
          ["Art and music", "3"],
          ["Library and reading", "2"],
        ],
        numeric: [1],
        note: "38 periods of 40 minutes each week.",
      },
      {
        kind: "prose",
        heading: "How we teach and assess",
        paragraphs: [
          "The class teacher teaches most subjects, so one adult sees how a child is doing across the whole day. Teachers work with the whole class, in small groups and one to one. Children who need extra help with reading join a short catch-up group three mornings a week.",
          "In Grades 1 to 3 we use continuous assessment (CAS), as the CDC requires: observation, classwork and short oral checks, with no terminal paper. From Grade 4 there are monthly unit tests and written terminal exams. Report cards describe what a child can do and what they are working on, as well as giving marks.",
        ],
      },
      schoolDay(),
      {
        kind: "quote",
        text: [
          "Our daughter's class teacher noticed she was struggling with fractions before we did, and phoned us the same week.",
        ],
        name: "Parent of a Grade 4 student",
        role: "Primary",
      },
    ],
  },

  "/academics/lower-secondary": {
    title: "Lower secondary, Grades 6 to 8",
    navTitle: "Lower secondary",
    lead: "Subject teachers take over, lab work begins and students start to manage their own homework and notebooks.",
    blocks: [
      {
        kind: "stage",
        chip: "Grades 6 to 8",
        heading: "Subject teachers, lab work and a diary",
        text: "Students have a different teacher for each main subject and a lab period in science every week, and they learn to plan their homework across the week.",
        questions: [
          {
            question: "Who do parents call?",
            answer:
              "The class teacher, who still meets the section each morning and checks diaries.",
          },
          {
            question: "How is a year assessed?",
            answer:
              "Monthly unit tests, practical work, class participation and the terminal exams. No single paper decides a year.",
          },
        ],
        cards: [
          {
            label: "Science lab",
            value: "1",
            unit: "period each week",
            note: "Simple experiments in pairs, then written up.",
          },
          {
            label: "Subjects with their own teacher",
            tags: [
              "Nepali",
              "English",
              "Mathematics",
              "Science",
              "Social studies",
            ],
          },
          { label: "In the library", value: "14,000", unit: "books" },
        ],
      },
      {
        kind: "prose",
        heading: "What we teach",
        paragraphs: [
          "Students have a different teacher for Nepali, English, mathematics, science and social studies. Science includes a weekly lab period, where students do simple experiments in pairs and write them up. Computer lessons move to the two computer labs, which have 64 computers.",
          "A class teacher still meets the section each morning, checks diaries and is the first contact for parents. In Grade 8 students choose a project for the science exhibition in Bhadra.",
        ],
      },
      {
        kind: "table",
        heading: "Subjects and periods",
        columns: ["Subject", "Periods per week"],
        rows: [
          ["Nepali", "5"],
          ["English", "6"],
          ["Mathematics", "6"],
          ["Science, including lab", "6"],
          ["Social studies", "4"],
          ["Computer", "3"],
          ["Health and physical education", "2"],
          ["Moral education", "2"],
          ["Art and music", "2"],
          ["Library and reading", "2"],
        ],
        numeric: [1],
        note: "38 periods of 40 minutes each week.",
      },
      {
        kind: "prose",
        heading: "How we teach and assess",
        paragraphs: [
          "Teachers set homework in every subject and record it in the diary. Students learn to plan across a week, which is the main thing they need from this stage. Each term has a project or practical assessment in science and social studies.",
          "Assessment combines monthly unit tests, practical work, class participation and the terminal exams. No single paper decides a year, and the report card shows each part.",
        ],
      },
      {
        kind: "bullets",
        heading: "Students in Grades 6 to 8 also",
        items: [
          "Join one of ten Friday clubs and one of four houses",
          "Borrow books from the library, which has 14,000",
          "Take part in the science exhibition in Bhadra and sports week in Mangsir",
          "Have a health check-up twice a year, with eyes, teeth, height and weight",
        ],
      },
      schoolDay(),
    ],
  },

  "/academics/secondary": {
    title: "Secondary, Grades 9 and 10",
    navTitle: "Secondary",
    lead: "Two years of preparation for the SEE, with monthly unit tests, extra classes and a pre-board exam.",
    photo: PHOTOS.blackboard,
    blocks: [
      {
        kind: "stage",
        chip: "Grades 9 and 10",
        heading: "Two years to the SEE",
        text: "From Grade 9, teachers use past SEE questions so students get used to the paper. Grade 10 finishes the syllabus by Poush and spends the last months revising.",
        questions: [
          {
            question: "How did the last SEE go?",
            answer:
              "All 118 students passed in 2082, and 44 got an A+ GPA (3.6 or above).",
          },
          {
            question: "What if my child falls behind?",
            answer:
              "They join a free extra class after school on Tuesdays and Thursdays, until 4:45 pm.",
          },
        ],
        link: { href: "/academics/results", label: "See the results" },
        cards: [
          {
            label: "SEE, 2082 BS",
            value: "3.24",
            unit: "average GPA",
            share: 44 / 118,
            note: "44 of 118 students got an A+",
          },
          {
            label: "SEE subjects",
            tags: [
              "Nepali",
              "English",
              "Mathematics",
              "Science",
              "Social studies",
              "Optional maths",
              "Computer or accounts",
            ],
          },
          { label: "Each week", value: "38", unit: "periods of 40 minutes" },
        ],
      },
      {
        kind: "prose",
        heading: "What we teach",
        paragraphs: [
          "Students study the compulsory SEE subjects: Nepali, English, mathematics, science and social studies. They also take two optional subjects. Optional mathematics is one, and the other is computer science or accounts. Health and physical education and moral education continue.",
          "Grade 9 covers the first half of each syllabus thoroughly. Grade 10 finishes the syllabus by Poush and spends the last months revising.",
        ],
      },
      {
        kind: "table",
        heading: "Subjects and periods",
        columns: ["Subject", "Periods per week"],
        rows: [
          ["Nepali", "5"],
          ["English", "6"],
          ["Mathematics", "6"],
          ["Science", "6"],
          ["Social studies", "4"],
          ["Optional subjects (two)", "7"],
          ["Health and physical education", "2"],
          ["Moral education", "2"],
        ],
        numeric: [1],
        note: "38 periods of 40 minutes each week.",
      },
      {
        kind: "prose",
        heading: "How we teach and assess",
        paragraphs: [
          "From Grade 9, teachers use past SEE questions so students get used to the shape of the paper, and teach students to write answers that show their working. Students who fall behind attend a free extra class after school twice a week.",
          "There are monthly unit tests and the terminal exams each year. Grade 10 sits a pre-board exam before the SEE, marked by teachers other than the class teacher, and the result is discussed with each family. It guides the final weeks of revision and does not count towards the SEE.",
        ],
      },
      {
        kind: "list",
        heading: "The Grade 10 year",
        style: "steps",
        items: [
          {
            title: "Baisakh to Asar",
            text: "Start the Grade 10 syllabus. First terminal exam in Asar.",
          },
          {
            title: "Shrawan to Poush",
            text: "Finish the syllabus. Second terminal exam in Mangsir, parent-teacher meeting in Poush.",
          },
          {
            title: "Magh to Falgun",
            text: "Revision classes after school, the pre-board exam, the educational tour and the farewell in Falgun.",
          },
          {
            title: "Chaitra",
            text: "The SEE, set by the national board. Admit cards are given out by the school.",
          },
        ],
      },
      schoolDay(
        "School ends; extra class on Tuesdays and Thursdays until 4:45 pm",
      ),
    ],
  },

  "/academics/plus-two": {
    title: "Grades 11 and 12",
    navTitle: "Grades 11 and 12",
    lead: "Science and Management streams that follow the NEB syllabus. Plus Two has been part of the school since 2072 BS.",
    photo: PHOTOS.books,
    blocks: [
      {
        kind: "stage",
        chip: "Science and Management",
        heading: "Two streams to the NEB exam",
        text: "All students take English, Nepali, and social studies and life skills, plus four subjects of their stream. Teachers expect more independent work.",
        questions: [
          {
            question: "What do I need to get in?",
            answer:
              "Science: an SEE GPA of 2.8 or above, with C+ in science and mathematics. Management: an SEE GPA of 2.0 or above. Entry also depends on a short test and the seats left.",
          },
          {
            question: "Who helps with college choices?",
            answer:
              "Dipendra Karki, the Plus Two coordinator, meets each student once a term about college and scholarship applications.",
          },
        ],
        link: { href: "/admissions/how-to-apply", label: "How to apply" },
        cards: [
          {
            label: "NEB Grade 12, 2082 BS",
            value: "96",
            unit: "% passed",
            share: 0.96,
            note: "92 students sat the exam",
          },
          {
            label: "Science stream",
            tags: [
              "Physics",
              "Chemistry",
              "Mathematics",
              "Biology or computer",
            ],
          },
          {
            label: "Management stream",
            tags: [
              "Accountancy",
              "Economics",
              "Business studies",
              "Hotel management or computer",
            ],
          },
        ],
      },
      {
        kind: "prose",
        heading: "What we teach",
        paragraphs: [
          "Students choose one of two streams at admission. All students take English, Nepali, and social studies and life skills, plus four subjects of their stream. Teachers expect more independent work: a reading list for each subject, short reports, and a presentation once a term.",
          "Plus Two is coordinated by Dipendra Karki. He meets each student once a term to talk about college choices and scholarship applications.",
        ],
      },
      {
        kind: "table",
        heading: "Subjects and periods",
        columns: ["Subject", "Science", "Management"],
        rows: [
          ["English", "4", "4"],
          ["Nepali", "3", "3"],
          ["Social studies and life skills", "3", "3"],
          ["Physics", "7", "None"],
          ["Chemistry", "7", "None"],
          ["Biology or computer science", "7", "None"],
          ["Mathematics", "7", "None"],
          ["Accountancy", "None", "7"],
          ["Economics", "None", "7"],
          ["Business studies", "None", "7"],
          ["Hotel management or computer science", "None", "7"],
        ],
        numeric: [1, 2],
        note: "38 periods of 40 minutes each week. Students take the optional subject they chose at admission.",
      },
      {
        kind: "table",
        heading: "Science and Management",
        columns: ["", "Science", "Management"],
        rows: [
          [
            "Stream subjects",
            "Physics, chemistry, mathematics, and biology or computer science",
            "Accountancy, economics, business studies, and hotel management or computer science",
          ],
          [
            "Suits students who",
            "Enjoy practical work and mathematics and plan to study medicine, engineering or science",
            "Like numbers and organising, and plan to study business, law, hotel management or accounting",
          ],
          [
            "Entry requirement",
            "SEE GPA of 2.8 or above, with C+ in science and mathematics",
            "SEE GPA of 2.0 or above",
          ],
          ["Monthly tuition", "NPR 14,800", "NPR 11,200"],
        ],
        note: "Entry also depends on a short test and the seats left in each section.",
      },
      {
        kind: "prose",
        heading: "How we teach and assess",
        paragraphs: [
          "The school sets internal assessments, practicals and project work. The NEB sets the Grade 11 and Grade 12 board exams. We hold two terminal exams and a final each year, and a pre-board exam in Grade 12. Science practicals are marked by the subject teacher, and the NEB sends an external examiner to the Grade 12 practical.",
          "Science students work in the physics, chemistry and biology labs every week. The labs are open after class before the board exams.",
        ],
      },
      {
        kind: "quote",
        text: [
          "I joined in Grade 11 for science. The labs were open whenever we needed them, and the teachers stayed after class before the board exams.",
        ],
        name: "Former student, class of 2082",
        role: "Science stream",
      },
      schoolDay(),
    ],
  },

  "/academics/assessment": {
    title: "Assessment and grading",
    navTitle: "Assessment",
    lead: "How terminal exams, class work and the national grading scale combine into a report card.",
    photo: PHOTOS.writing,
    blocks: [
      {
        kind: "list",
        heading: "The three exams",
        intro:
          "Every class sits three exams during the school year, which begins in Baisakh.",
        style: "steps",
        items: [
          {
            title: "First terminal",
            text: "In Asar. Covers the work of the first term and gives an early picture.",
          },
          {
            title: "Second terminal",
            text: "In Mangsir. Covers the first two terms. The report card goes home in Poush.",
          },
          {
            title: "Final exam",
            text: "In Chaitra. Covers the whole year and decides promotion to the next grade.",
          },
        ],
      },
      {
        kind: "prose",
        heading: "Unit tests and continuous assessment",
        paragraphs: [
          "Grades 4 to 10 have a monthly unit test in each main subject. Marks from these tests, homework, practical work, projects and class participation are added to the terminal exam marks, so one bad day does not decide a result.",
          "Grades 1 to 3 use continuous assessment (CAS), as the CDC requires. Teachers record what a child can do from classwork and short oral checks instead of marking a terminal paper. Teachers return marked tests within a week and go over the common mistakes in class.",
        ],
      },
      {
        kind: "table",
        heading: "Grading scale",
        intro:
          "We use the national letter grade and grade point scale from Grade 4.",
        columns: ["Percentage", "Grade", "Grade point", "Description"],
        rows: [
          ["90 to 100", "A+", "4.0", "Outstanding"],
          ["80 to 90", "A", "3.6", "Excellent"],
          ["70 to 80", "B+", "3.2", "Very good"],
          ["60 to 70", "B", "2.8", "Good"],
          ["50 to 60", "C+", "2.4", "Satisfactory"],
          ["40 to 50", "C", "2.0", "Acceptable"],
          ["35 to 40", "D", "1.6", "Basic"],
          ["Below 35", "NG", "None", "Not graded"],
        ],
        numeric: [2],
        note: "A student's GPA is the average of the grade points of all subjects, weighted by credit hours.",
      },
      {
        kind: "prose",
        heading: "Report cards and meetings",
        paragraphs: [
          "After each terminal exam, every family gets a report card with the mark and grade for each subject, attendance, and a comment from the class teacher. Report cards for Grades 1 to 3 describe reading, writing, number work and behaviour.",
          "The class teacher meets each family at a parent-teacher meeting after each terminal. The date is posted in the notices and written in the diary. If you cannot come, tell the class teacher and another time will be set. You may ask to see a marked answer sheet within seven days of the meeting.",
        ],
      },
    ],
  },

  "/academics/results": {
    title: "Results",
    lead: "SEE and NEB Grade 12 results for the last three years. The most recent are for the exams of 2082 BS.",
    photo: PHOTOS.books,
    blocks: [
      {
        kind: "results",
        heading: "The exams of 2082 BS",
        intro:
          "The SEE in Grade 10 and the NEB exam in Grade 12, with the two years before.",
        items: [
          {
            badge: "SEE · Grade 10",
            value: "3.24",
            unit: "/ 4.0",
            title: "Average GPA",
            text: "118 students sat the SEE in 2082, and all passed.",
            years: [
              { label: "2080", value: 3.09, shown: "3.09" },
              { label: "2081", value: 3.17, shown: "3.17" },
              { label: "2082", value: 3.24, shown: "3.24" },
            ],
          },
          {
            badge: "SEE · Grade 10",
            value: "44",
            unit: "students",
            title: "Got an A+ GPA",
            text: "3.6 or above, out of 118.",
            years: [
              { label: "2080", value: 33, shown: "33" },
              { label: "2081", value: 39, shown: "39" },
              { label: "2082", value: 44, shown: "44" },
            ],
          },
          {
            badge: "NEB · Grade 12",
            value: "96",
            unit: "%",
            title: "Passed the NEB exam",
            text: "92 students, Science and Management together.",
            years: [
              { label: "2080", value: 92, shown: "92%" },
              { label: "2081", value: 94, shown: "94%" },
              { label: "2082", value: 96, shown: "96%" },
            ],
          },
        ],
      },
      {
        kind: "table",
        heading: "SEE results, Grade 10",
        columns: [
          "Year (BS)",
          "Students",
          "Average GPA",
          "GPA 3.6 or above",
          "Pass rate",
        ],
        rows: [
          ["2080", "104", "3.09", "33", "98%"],
          ["2081", "109", "3.17", "39", "99%"],
          ["2082", "118", "3.24", "44", "100%"],
        ],
        numeric: [1, 2, 3, 4],
        note: "Pass rate is the share of students who received a grade in every subject.",
      },
      {
        kind: "table",
        heading: "NEB results, Grade 12",
        columns: ["Year (BS)", "Students", "Average GPA", "Pass rate"],
        rows: [
          ["2080", "77", "2.94", "92%"],
          ["2081", "84", "3.01", "94%"],
          ["2082", "92", "3.08", "96%"],
        ],
        numeric: [1, 2, 3],
        note: "Science and Management students are counted together. In 2082, two students re-sat one subject.",
      },
      {
        kind: "prose",
        heading: "Where to find results",
        paragraphs: [
          "Results of school exams reach families on the report card, at the parent-teacher meeting. SEE and NEB results are posted on the notices page as soon as the boards release them.",
        ],
      },
      {
        kind: "action",
        heading: "Latest results",
        text: "Terminal results and board results are posted on the notices page as they are released.",
        link: { href: "/notices", label: "Go to notices" },
      },
    ],
  },
};
