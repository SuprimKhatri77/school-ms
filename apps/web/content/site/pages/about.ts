import { PHOTOS } from "../photos";
import type { Page } from "../types";

export const ABOUT_PAGES: Record<string, Page> = {
  "/about": {
    title: "About BMC School",
    navTitle: "Overview",
    lead: "A private, co-educational day school in Budhanilkantha, Kathmandu, from Nursery to Grade 12. It opened in 2056 BS with 46 children.",
    photo: PHOTOS.terraces,
    blocks: [
      {
        kind: "figures",
        chip: "Since 2056 BS",
        heading: "Small enough for every child to be known by name",
        text: "We teach children from Nursery to the Grade 12 board exams. Sections have at most 32 students, and 24 in pre-primary.",
        links: [
          { href: "/about/history", label: "Read our history" },
          { href: "/about/principal", label: "Meet the principal" },
        ],
        items: [
          {
            value: "1,280",
            label: "Students",
            text: "From Nursery to Grade 12, in the 2083 school year.",
            icon: "users",
          },
          {
            value: "17 to 1",
            label: "Students for each teacher",
            text: "With 76 teachers. Class teachers call home first.",
            icon: "chalkboard",
          },
          {
            value: "96%",
            label: "Passed the NEB Grade 12 exam",
            text: "92 students sat it in 2082.",
            icon: "graduation",
          },
          {
            value: "27 years",
            label: "Since we opened",
            text: "With 46 children in a rented house.",
            icon: "calendar",
          },
        ],
      },
      {
        kind: "prose",
        heading: "What we do",
        paragraphs: [
          "BMC School is an English-medium day school with 1,280 students and 76 teachers. We follow the national curriculum of the Curriculum Development Centre (CDC), and the school is affiliated to the National Examinations Board (NEB). Students sit the SEE in Grade 10 and the NEB exam in Grade 12.",
          "Each section has at most 32 students, and 24 in pre-primary. The class teacher is the first person a parent should call. Subject teachers take over from Grade 6, and every teacher writes a short comment on each report card.",
          "The campus is below Shivapuri hill, at the northern edge of the Kathmandu valley, on about 24 ropani of land. There is no hostel. All students go home each afternoon, by school bus or with their families.",
        ],
      },
      {
        kind: "list",
        heading: "Find out more",
        style: "points",
        items: [
          {
            title: "A message from the principal",
            href: "/about/principal",
            icon: "chats",
            text: "Sunita Sharma on what the school stands for and what she asks of parents.",
          },
          {
            title: "Our history",
            href: "/about/history",
            icon: "clock",
            text: "From a rented house in 2056 BS to Grade 12 in 2072 BS.",
          },
          {
            title: "Mission and values",
            href: "/about/mission",
            icon: "compass",
            text: "What we promise to students and families.",
          },
          {
            title: "Leadership",
            href: "/about/leadership",
            icon: "users",
            text: "The school leaders, the staff you will meet and the board chair.",
          },
          {
            title: "Facilities",
            href: "/about/facilities",
            icon: "building",
            text: "Classrooms, labs, library, grounds, sick bay and buses.",
          },
        ],
      },
      {
        kind: "action",
        heading: "Come and see the school",
        text: "Tours run on Fridays at 10:00 during admissions, from Poush to Magh. At other times, call the admissions office to book a time.",
        link: { href: "/admissions/visit", label: "Arrange a visit" },
      },
    ],
  },

  "/about/principal": {
    title: "Message from the principal",
    navTitle: "Principal",
    lead: "Sunita Sharma has been principal since 2071 BS. She writes to families about how the school works and what it asks of them.",
    blocks: [
      {
        kind: "prose",
        paragraphs: [
          "Before I became principal in 2071 BS, I taught English for 14 years, and I still try to learn every new student's name in the first month. I mention it because it shows what I think a school is for. Before it teaches a child anything, it has to know that child.",
          "A school is a place where children should feel safe enough to ask questions and be wrong in front of others. A student who is afraid of being laughed at will stop putting a hand up, and a teacher who never hears the wrong answers cannot find out what has not been understood. We spend a lot of effort on this, in how teachers respond in class and how we deal with unkind behaviour in the corridors and on the bus.",
          "We follow the national curriculum and we take the SEE and NEB exams seriously, because the results open doors for our students. We also ask teachers to explain the reasoning behind a topic before they test it, and to ask students to explain it back. A child who understands why a method works will still be able to use it when the question is asked in an unfamiliar way.",
          "Parents are part of this. Our class teachers will call you when something is going well as well as when something is wrong. We ask you in return to read the diary each evening, to come to the parent-teacher meeting after each terminal exam, and to tell us early when something at home is affecting your child. We will keep what you tell us private.",
          "I also ask for patience with the slow subjects. Handwriting in Grade 2, long division in Grade 5 and essay writing in Grade 9 all take longer than anyone would like. Children get there at different speeds, and our job is to notice who needs more time and give it without making them feel behind.",
          "My door is open on working days. The office is open from 9:00 am to 4:00 pm, and on Fridays until 1:30 pm. If you are thinking about joining the school, I would like to meet you and your child. Please come and see us.",
        ],
      },
      {
        kind: "people",
        heading: "About the principal",
        people: [
          {
            name: "Sunita Sharma",
            role: "Principal since 2071 BS",
            text: "MEd, Tribhuvan University. Taught English for 14 years before becoming principal.",
          },
        ],
      },
      {
        kind: "action",
        heading: "Speak to the office",
        text: "To ask for a meeting with the principal, call the office on 01-4372410 or send a note through your child's diary.",
        link: { href: "/contact", label: "Contact the office" },
      },
    ],
  },

  "/about/history": {
    title: "Our history",
    navTitle: "History",
    lead: "BMC School opened in 2056 BS with 46 children in a rented house. It has grown one stage at a time since.",
    blocks: [
      {
        kind: "prose",
        heading: "2056 BS: a rented house",
        paragraphs: [
          "A small group of local teachers and parents started the school in Baisakh 2056 BS, with Madhav Prasad Ghimire as the founding chair. They wanted a school close to home in Budhanilkantha that did not depend on rote learning. They rented a house and enrolled 46 children in the pre-primary and the first grades.",
          "Parents helped from the first week. They carried benches, painted the boards and cooked for the first annual day.",
        ],
      },
      {
        kind: "prose",
        heading: "2056 to 2063: growing a grade a year",
        paragraphs: [
          "Each year the first students moved up and a new grade was added behind them. The house filled up, and the school ran in two shifts for a time. In 2063 BS BMC moved to its own campus of about 24 ropani at Narayanthan, where it stands today.",
        ],
      },
      {
        kind: "prose",
        heading: "2071 BS: a new principal and the labs",
        paragraphs: [
          "Sunita Sharma became principal in 2071 BS. The first big project of her time was the science block, with separate labs for physics, chemistry and biology, so that every student from Grade 6 could do practical work every week.",
        ],
      },
      {
        kind: "prose",
        heading: "2072 BS: Plus Two",
        paragraphs: [
          "Many families asked us to keep their children after the SEE. In 2072 BS we began Grade 11 with Science and Management streams, under the NEB. Many of today's teachers studied here themselves and came back to teach.",
        ],
      },
      {
        kind: "table",
        heading: "Milestones",
        columns: ["Year (BS)", "What happened"],
        rows: [
          ["2056", "School opens in a rented house with 46 children"],
          ["2063", "Moves to its own campus of about 24 ropani"],
          ["2071", "Sunita Sharma becomes principal; science labs built"],
          ["2072", "Plus Two begins with Science and Management streams"],
          [
            "2082",
            "118 students sit the SEE and all pass; 96% pass the NEB Grade 12 exam",
          ],
          ["2083", "1,280 students and 76 teachers"],
        ],
        numeric: [0],
      },
      {
        kind: "prose",
        heading: "The school song",
        paragraphs: [
          "The school song was written by two teachers in 2058 BS and has been sung by every class since. The whole school sings it at assembly each Sunday morning, standing in lines on the ground. Former students often say it is the thing they remember first.",
        ],
      },
    ],
  },

  "/about/mission": {
    title: "Mission and values",
    navTitle: "Mission",
    lead: "What we are here to do, the four values we teach by, and what you can expect from us as a parent.",
    blocks: [
      {
        kind: "list",
        heading: "Our mission and the four values we teach by",
        intro:
          "These four values decide how we plan lessons, mark work and deal with problems.",
        style: "points",
        aside: {
          title: "Our mission",
          text: "To teach every child to read, reason and behave well towards others, and to prepare them for the national exams without losing sight of the child.",
          facts: [
            { label: "Progress report", value: "Each term" },
            { label: "Parent-teacher meeting", value: "After each terminal" },
            { label: "Section size", value: "32 at most" },
          ],
        },
        items: [
          {
            title: "Understanding before marks",
            icon: "lightbulb",
            meta: "In every lesson",
            text: "Teachers explain the reasoning, and ask students to explain it back, before a topic is tested.",
          },
          {
            title: "Respect for everyone",
            icon: "heart",
            meta: "Corridors and buses too",
            text: "Students, staff and visitors are treated politely, and bullying is dealt with quickly and openly.",
          },
          {
            title: "Honest reporting",
            icon: "report",
            meta: "Each term",
            text: "Parents get clear progress reports each term, including the things a child finds difficult.",
          },
          {
            title: "Care for the community",
            icon: "handshake",
            meta: "Every class, every year",
            text: "Every class takes part in a clean-up, a visit or a service project each year.",
          },
        ],
      },
      {
        kind: "list",
        heading: "What you can expect",
        intro: "These are promises we hold ourselves to.",
        style: "points",
        items: [
          {
            title: "You will know your child's teacher.",
            text: "Every class has a class teacher whose phone number you will have in the first week.",
          },
          {
            title: "You will hear from us early.",
            text: "If your child is struggling, missing school or unhappy, we will tell you within the week and not wait for the report card.",
          },
          {
            title: "You will see real marks.",
            text: "Report cards show actual marks and grades for each subject, with a comment from the teacher.",
          },
          {
            title: "You will be able to meet us.",
            text: "There is a parent-teacher meeting after each terminal exam, and you can ask for a meeting at any other time.",
          },
          {
            title: "You will get an answer.",
            text: "Calls and written notes receive a reply within two working days.",
          },
          {
            title: "You will be told about the money.",
            text: "Fees are listed in writing, and nothing is added during the year without a notice sent home first.",
          },
        ],
      },
      {
        kind: "quote",
        text: [
          "The report card is honest. It tells us what our son finds hard, not only his marks, and the teacher explains it at the meeting.",
        ],
        name: "Parent of a Grade 8 student",
        role: "Lower secondary",
      },
    ],
  },

  "/about/leadership": {
    title: "Leadership",
    lead: "The people who run the school day to day, the staff families deal with most, and the chair of the board.",
    blocks: [
      {
        kind: "people",
        heading: "Leadership team",
        intro:
          "The team meets every Sunday morning. Each coordinator is responsible for the timetable, the teachers and the students of their stage.",
        people: [
          {
            name: "Sunita Sharma",
            role: "Principal",
            text: "Principal since 2071 BS. MEd, Tribhuvan University. Taught English for 14 years before.",
          },
          {
            name: "Ramesh Adhikari",
            role: "Vice principal",
            text: "Responsible for discipline, attendance and the examination office.",
          },
          {
            name: "Anjana Shrestha",
            role: "Coordinator, pre-primary",
            text: "Leads Nursery, LKG and UKG.",
          },
          {
            name: "Bikash Thapa",
            role: "Coordinator, primary",
            text: "Leads Grades 1 to 5.",
          },
          {
            name: "Mina Gurung",
            role: "Coordinator, secondary",
            text: "Leads Grades 6 to 10 and preparation for the SEE.",
          },
          {
            name: "Dipendra Karki",
            role: "Coordinator, Plus Two",
            text: "Leads Grades 11 and 12, and advises students on college and scholarship applications.",
          },
        ],
      },
      {
        kind: "people",
        heading: "Staff you may meet",
        intro:
          "These are the people parents deal with most outside the classroom.",
        people: [
          {
            name: "Sarita Maharjan",
            role: "Admissions officer",
            text: "Handles enquiries, tours, forms and results.",
          },
          {
            name: "Prakash Basnet",
            role: "Accounts",
            text: "Fees, receipts and the scholarship records.",
          },
          {
            name: "Nisha Rai",
            role: "School counsellor",
            text: "Full time. Meets students and families by appointment.",
          },
          {
            name: "Kalpana Tamang",
            role: "School nurse",
            text: "Full time, in the sick bay on every school day.",
          },
          {
            name: "Hari Bahadur Khadka",
            role: "Transport in-charge",
            text: "Routes, stops and bus questions.",
          },
        ],
      },
      {
        kind: "people",
        heading: "Chair of the board",
        intro:
          "The board approves the budget and fees, appoints the principal and reviews the school's results each year.",
        people: [
          {
            name: "Madhav Prasad Ghimire",
            role: "Founder and chair of the board",
            text: "One of the parents and teachers who started the school in 2056 BS.",
          },
        ],
      },
      {
        kind: "action",
        heading: "Reaching the leadership",
        text: "Write to the office and mark the note for the person you want to reach, or call 01-4372410.",
        link: { href: "/contact", label: "Contact the office" },
      },
    ],
  },

  "/about/facilities": {
    title: "Facilities",
    lead: "What the campus has for learning, sport and daily life, with the numbers.",
    blocks: [
      {
        kind: "list",
        heading: "On the campus",
        style: "points",
        items: [
          {
            title: "46 classrooms",
            text: "Sections of at most 32 students, 24 in pre-primary, with daylight in every room.",
          },
          {
            title: "Three science labs",
            text: "Separate physics, chemistry and biology labs, where students work in pairs.",
          },
          {
            title: "Two computer labs",
            text: "64 computers in all, with lessons from Nursery and coding club on Fridays.",
          },
          {
            title: "Library",
            text: "14,000 books in Nepali and English, and a reading room for 70 students.",
          },
          {
            title: "Grounds and courts",
            text: "A football ground, basketball and volleyball courts, and a table-tennis room.",
          },
          {
            title: "Hall",
            text: "Seats 500, for assembly, the annual day, exams and parent meetings.",
          },
          {
            title: "Canteen",
            text: "Cooks an optional lunch each day on site.",
          },
          {
            title: "Sick bay",
            text: "A full-time nurse on every school day, with beds and a first-aid store.",
          },
          {
            title: "Buses",
            text: "Nine buses on six routes, each with a driver, a woman helper and GPS tracking.",
          },
          {
            title: "Solar water heating",
            text: "Warm water for the sick bay, canteen and washrooms in winter.",
          },
          { title: "CCTV", text: "Cameras at the gates and in the corridors." },
        ],
      },
      {
        kind: "photo",
        photo: PHOTOS.lab,
        caption:
          "Every student from Grade 6 does practical work in the labs each week.",
      },
      {
        kind: "table",
        heading: "Library opening hours",
        columns: ["Day", "Hours"],
        rows: [
          ["Sunday to Thursday", "9:30 am to 4:00 pm"],
          ["Friday", "9:30 am to 1:30 pm"],
          ["Saturday and public holidays", "Closed"],
        ],
        note: "Students may borrow two books at a time for two weeks. Grades 11 and 12 may borrow four.",
      },
      {
        kind: "gallery",
        heading: "Around the school",
        photos: [PHOTOS.books, PHOTOS.football],
      },
    ],
  },
};
