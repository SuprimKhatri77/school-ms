import { PHOTOS } from "../photos";
import type { Page } from "../types";

export const STUDENT_LIFE_PAGES: Record<string, Page> = {
  "/student-life": {
    title: "Student life",
    navTitle: "Overview",
    lead: "The school day, the four houses and the school year, with links to clubs, sport, the arts and daily practicalities.",
    photo: PHOTOS.football,
    blocks: [
      {
        kind: "table",
        heading: "The school day",
        intro:
          "School runs from Sunday to Friday. Every day starts with assembly at 9:30 am.",
        columns: ["Group", "Sunday to Thursday", "Friday"],
        rows: [
          ["Nursery, LKG and UKG", "9:30 am to 1:30 pm", "9:30 am to 1:30 pm"],
          ["Grades 1 to 12", "9:30 am to 3:45 pm", "9:30 am to 1:30 pm"],
        ],
        note: "Saturday and public holidays are closed. Each day has a break and a lunch break, and play is part of both.",
      },
      {
        kind: "list",
        heading: "The four houses",
        intro:
          "Every student belongs to one house, named after a river. Houses compete in sport, quizzes, debate, art and cleanliness all year, and earn points towards the house cup, which is given on the annual day.",
        style: "points",
        items: [
          { title: "Koshi", text: "Colour: red." },
          { title: "Gandaki", text: "Colour: yellow." },
          { title: "Karnali", text: "Colour: green." },
          { title: "Mahakali", text: "Colour: purple." },
        ],
      },
      {
        kind: "list",
        heading: "The school year",
        intro:
          "The main events, month by month. Exact dates are on the calendar page.",
        style: "points",
        items: [
          {
            title: "Bhadra",
            text: "Teej celebration and the science exhibition.",
          },
          {
            title: "Asoj and Kartik",
            text: "Dashain and Tihar holidays, about three weeks.",
          },
          {
            title: "Mangsir",
            text: "Sports week and the second terminal exam.",
          },
          {
            title: "Poush and Magh",
            text: "Winter break of about two weeks, and Saraswati Puja on Basanta Panchami.",
          },
          {
            title: "Falgun",
            text: "Annual day, and the Grade 10 educational tour and farewell.",
          },
          {
            title: "Chaitra",
            text: "The final exams, and the SEE for Grade 10.",
          },
        ],
      },
      {
        kind: "prose",
        heading: "The student council",
        paragraphs: [
          "The student council has members from Grades 6 to 12, elected by their classmates each Baisakh. The council meets the principal once a month to raise things students want changed, from canteen choices to the state of the toilets.",
          "Each house also has a captain and a vice-captain, chosen by the teachers and students of that house.",
        ],
      },
      {
        kind: "list",
        heading: "More about student life",
        style: "cards",
        intro:
          "Clubs on Friday afternoons, sports week each Mangsir, and work shown on the annual day.",
        items: [
          {
            tag: "Ten clubs",
            title: "Clubs",
            href: "/student-life/clubs",
            photo: PHOTOS.lab,
            text: "Ten clubs, every Friday from 12:00 to 1:30 pm.",
          },
          {
            tag: "Four houses",
            title: "Sports",
            href: "/student-life/sports",
            photo: PHOTOS.football,
            text: "Football, basketball, volleyball, table tennis, athletics, taekwondo and chess.",
          },
          {
            tag: "Annual day",
            title: "Arts",
            href: "/student-life/arts",
            photo: PHOTOS.pencils,
            text: "Madal, guitar, harmonium, choir, art and craft.",
          },
          {
            tag: "Every day",
            title: "Wellbeing",
            href: "/student-life/wellbeing",
            photo: PHOTOS.hillsides,
            text: "The counsellor, the nurse and the anti-bullying policy.",
          },
          {
            tag: "Six routes",
            title: "Transport",
            href: "/student-life/transport",
            photo: PHOTOS.valley,
            text: "Nine buses on six routes.",
          },
          {
            tag: "Lunch optional",
            title: "Uniform and meals",
            href: "/student-life/uniform-and-meals",
            photo: PHOTOS.terraces,
            text: "What to wear and the canteen lunch.",
          },
        ],
      },
    ],
  },

  "/student-life/clubs": {
    title: "Clubs",
    lead: "Ten clubs meet every Friday from 12:00 to 1:30 pm, before school closes at 1:30. Every student from Grade 4 joins one.",
    photo: PHOTOS.writing,
    blocks: [
      {
        kind: "list",
        heading: "The clubs",
        style: "points",
        items: [
          {
            title: "Science club",
            text: "Students build models, run experiments and prepare projects for the science exhibition in Bhadra.",
          },
          {
            title: "Eco club",
            text: "Students look after the school garden and the compost pit, plant trees in Shrawan and count the school's waste each month.",
          },
          {
            title: "Coding and robotics",
            text: "Students learn to program in the computer labs, starting with simple games and moving to small robots.",
          },
          {
            title: "English and Nepali debate",
            text: "Students practise speaking in both languages and take part in inter-school debates.",
          },
          {
            title: "Literature club",
            text: "Students read, write stories and poems, and produce the school magazine.",
          },
          {
            title: "Music club",
            text: "Madal, guitar, harmonium and choir, with a performance at assembly each term.",
          },
          {
            title: "Art and craft",
            text: "Painting, drawing, paper craft and clay, with work shown on the annual day.",
          },
          {
            title: "Nepal Scouts",
            text: "Camping skills, first aid, knots and community service.",
          },
          {
            title: "Junior Red Cross",
            text: "First aid, health campaigns and school clean-ups, with a trained teacher.",
          },
          {
            title: "Chess club",
            text: "Weekly games and a house tournament, with a team for inter-school events.",
          },
        ],
      },
      {
        kind: "prose",
        heading: "How it works",
        paragraphs: [
          "Students choose a club at the start of each term and may change when the next term begins. There is no fee, and the school supplies the materials. Each club has a teacher in charge and a student leader from Grades 9 to 12, who plans the term with the teacher.",
          "Grades 1 to 3 have a weekly activity period on Fridays in place of a club. Clubs show their work at the annual day and at the science exhibition, and parents are welcome to come and see.",
        ],
      },
      {
        kind: "figures",
        heading: "Clubs in numbers",
        items: [
          { value: "10", label: "Clubs" },
          { value: "90 minutes", label: "Every Friday, 12:00 to 1:30 pm" },
          {
            value: "Grade 4",
            label: "Every student from this grade joins one",
          },
          { value: "0", label: "Fee for any club" },
        ],
      },
    ],
  },

  "/student-life/sports": {
    title: "Sports",
    lead: "Seven sports, a ground and courts on campus, inter-house competitions all year and a sports week in Mangsir.",
    photo: PHOTOS.football,
    blocks: [
      {
        kind: "list",
        heading: "What we play",
        style: "points",
        items: [
          {
            title: "Football",
            text: "Boys' and girls' teams for Grades 6 to 12, on the football ground.",
          },
          {
            title: "Basketball",
            text: "On the school courts, with teams in three age groups.",
          },
          {
            title: "Volleyball",
            text: "A mixed school team and inter-house matches.",
          },
          {
            title: "Table tennis",
            text: "Played in the table-tennis room, with a house tournament.",
          },
          {
            title: "Athletics",
            text: "Running, jumping and throwing, with trials for the inter-school meets.",
          },
          {
            title: "Taekwondo",
            text: "Weekly training with a certified instructor, and belt tests.",
          },
          {
            title: "Chess",
            text: "Played in the chess club and in the house tournament.",
          },
        ],
      },
      {
        kind: "prose",
        heading: "Matches and training",
        paragraphs: [
          "Koshi, Gandaki, Karnali and Mahakali compete in inter-house competitions throughout the year, and sports week in Mangsir ends with the finals and prize-giving. School teams also play inter-school matches against other schools in the valley.",
          "Teams train after school with a teacher in charge. A parent must sign the form before a student joins a team. A first-aid kit and the school nurse's number are always with the team.",
        ],
      },
      {
        kind: "prose",
        heading: "Kit and safety",
        paragraphs: [
          "Students wear the PE kit in house colours for PE periods and matches. They should bring water, and we stop outdoor sport on very hot or smoggy days. Younger children do games and movement, and the first rule of every game is that nobody is left out.",
        ],
      },
      {
        kind: "action",
        heading: "Want to try out",
        text: "Sports scholarships are open to students who play at district level or above. Ask the admissions office how the trial works.",
        link: { href: "/admissions/scholarships", label: "See scholarships" },
      },
    ],
  },

  "/student-life/arts": {
    title: "Music and art",
    navTitle: "Arts",
    lead: "Madal, guitar, harmonium and choir, art and craft, with a weekly lesson for every class and a show on the annual day.",
    photo: PHOTOS.pencils,
    blocks: [
      {
        kind: "list",
        heading: "What students learn",
        style: "points",
        items: [
          {
            title: "Madal and harmonium",
            text: "Students learn folk and classical rhythms and tunes, starting in Grade 3. The school provides the instruments.",
          },
          {
            title: "Guitar",
            text: "Group lessons in the music club from Grade 5, on the school's guitars.",
          },
          {
            title: "Choir",
            text: "The school choir sings at assembly and at festival events, in Nepali and English.",
          },
          {
            title: "Painting and drawing",
            text: "Students work with pencil, watercolour and poster colour, and paint a class mural on a corridor wall each year.",
          },
          {
            title: "Craft",
            text: "Paper craft, clay and weaving, with a Tihar lamp-making day for younger classes.",
          },
          {
            title: "Drama and dance",
            text: "Short plays and folk dances for the annual day, and for Teej and Saraswati Puja.",
          },
        ],
      },
      {
        kind: "prose",
        heading: "The annual day",
        paragraphs: [
          "Every student takes part in the annual day in Falgun, whether they sing, dance, act, play an instrument or help backstage. It is held in the school hall, which seats 500, and each family may bring two guests.",
          "Students' paintings are put up in the corridors and the hall for the week, and families can buy small items made in craft classes. The money goes towards materials for next year.",
        ],
      },
      {
        kind: "gallery",
        heading: "Art and craft",
        photos: [PHOTOS.pencils, PHOTOS.writing],
      },
    ],
  },

  "/student-life/wellbeing": {
    title: "Wellbeing and safety",
    navTitle: "Wellbeing",
    lead: "A full-time counsellor, a full-time nurse and a clear anti-bullying policy, so that students and parents know whom to tell.",
    blocks: [
      {
        kind: "people",
        heading: "Who looks after wellbeing",
        people: [
          {
            name: "Nisha Rai",
            role: "School counsellor",
            text: "Full time. Meets students and families by appointment on school days. Students may ask to see her directly. What they say is kept private, except where a child's safety is at risk.",
          },
          {
            name: "Kalpana Tamang",
            role: "School nurse",
            text: "Full time, in the sick bay on every school day. Treats minor injuries, looks after students who feel unwell and calls parents when a child must go home.",
          },
          {
            name: "Class teachers",
            role: "First contact",
            text: "Notice changes in mood, friendships and attendance, and pass concerns to the counsellor.",
          },
        ],
      },
      {
        kind: "bullets",
        heading: "Health check-ups",
        intro: "Twice a year every student is checked by the nurse.",
        items: [
          "Eyes",
          "Teeth",
          "Height and weight",
          "A note home if anything needs a doctor's attention",
        ],
      },
      {
        kind: "prose",
        heading: "Anti-bullying",
        paragraphs: [
          "Bullying means repeated unkind behaviour, in person or online, that hurts or frightens another student. It is not accepted at BMC School. Students who report bullying are listened to the same day. The class teacher speaks to the students involved and their parents, and serious or repeated cases go to the vice principal, Ramesh Adhikari.",
          "We aim to stop the behaviour, protect the student who was hurt and help the student who did the harm to change. We keep a record of every case.",
        ],
      },
      {
        kind: "prose",
        heading: "Safety on campus",
        paragraphs: [
          "CCTV covers the gates and corridors. Visitors sign in at the gate and are not left alone with students. Staff are not allowed to hit or humiliate students. Concerns about a child's safety go to the principal, who leads child protection at the school.",
          "If a child may be at risk of harm at home or elsewhere, we talk to the family first where it is safe to do so, and work with local child protection services when needed.",
        ],
      },
      {
        kind: "list",
        heading: "If you are worried",
        intro:
          "Any parent, student or visitor can raise a concern at any time.",
        style: "steps",
        items: [
          {
            title: "Tell the class teacher",
            text: "Call, write in the diary or come to the school. Say what you have seen and when.",
          },
          {
            title: "Or go to the counsellor or vice principal",
            text: "Use this route if you would rather not speak to the class teacher.",
          },
          {
            title: "Or write to the principal",
            text: "Put it in a sealed note marked private, and hand it to the office or send it by email.",
          },
          {
            title: "We will reply within two working days",
            text: "Urgent concerns about safety are dealt with the same day.",
          },
        ],
      },
    ],
  },

  "/student-life/transport": {
    title: "Transport",
    lead: "Nine buses on six routes bring students to school in the morning and take them home in the afternoon.",
    blocks: [
      {
        kind: "table",
        heading: "Bus routes",
        columns: [
          "Route",
          "Stops",
          "Morning pick-up from",
          "Afternoon drop by",
        ],
        rows: [
          ["1", "Maharajgunj to Baluwatar", "8:20 am", "4:35 pm"],
          ["2", "Chabahil to Gaushala", "8:25 am", "4:40 pm"],
          ["3", "Gongabu to Samakhushi", "8:25 am", "4:40 pm"],
          ["4", "Tokha to Grande", "8:15 am", "4:45 pm"],
          ["5", "Kapan to Mandikatar", "8:20 am", "4:40 pm"],
          ["6", "Golfutar to Hattigauda", "8:25 am", "4:35 pm"],
        ],
        numeric: [0],
        note: "Sunday to Thursday. On Fridays the afternoon drop is about two hours earlier, after school closes at 1:30 pm.",
      },
      {
        kind: "list",
        heading: "On every bus",
        style: "points",
        items: [
          {
            title: "A driver and a woman helper",
            text: "The helper sees each child on and off the bus, and waits at stops for young children.",
          },
          {
            title: "GPS tracking",
            text: "The transport office can see where each bus is, and calls families if a bus is late.",
          },
          {
            title: "A first-aid kit",
            text: "Checked each month by the school nurse.",
          },
        ],
      },
      {
        kind: "table",
        heading: "Monthly bus fee",
        intro: "Charged by zone, for the 2084 session.",
        columns: ["Zone", "Per month (NPR)"],
        rows: [
          ["Zone 1, nearest to the school", "2,800"],
          ["Zone 2", "3,500"],
          ["Zone 3, farthest", "4,200"],
        ],
        numeric: [1],
        note: "The transport in-charge will tell you which zone your stop is in.",
      },
      {
        kind: "bullets",
        heading: "Rules for the bus",
        items: [
          "Be at the stop five minutes before the pick-up time. The bus waits for no more than two minutes.",
          "Wear the school uniform and carry the bus card.",
          "Stay seated, keep bags on your lap or in the rack, and wear the seat belt where one is fitted.",
          "Be polite to the driver, the helper and other students.",
          "No food, loud music or throwing things.",
          "Only an adult named on the transport form may collect a child from the bus stop.",
        ],
      },
      {
        kind: "prose",
        heading: "Changes and refunds",
        paragraphs: [
          "To start, stop or change a route, tell the transport office before the 25th of the month before. If the bus is late or has broken down, the helper or the transport office will call the families on that route.",
        ],
      },
      {
        kind: "action",
        heading: "Transport office",
        text: "For route questions or changes, call Hari Bahadur Khadka, the transport in-charge, on 985-1023456 on a working day.",
        link: { href: "/contact", label: "Contact details" },
      },
    ],
  },

  "/student-life/uniform-and-meals": {
    title: "Uniform and meals",
    lead: "What students wear, where to buy it, and what the canteen serves for lunch.",
    blocks: [
      {
        kind: "table",
        heading: "Uniform",
        columns: ["Item", "What students wear"],
        rows: [
          ["Shirt or blouse", "Sky blue"],
          ["Trousers or skirt", "Navy"],
          ["Sweater, in winter", "Navy, with the school crest"],
          ["Shoes", "Black, polished"],
          [
            "PE kit, on PE days",
            "In house colours: red for Koshi, yellow for Gandaki, green for Karnali, purple for Mahakali",
          ],
        ],
        note: "Students wear the winter sweater from Mangsir to Falgun. Plain navy or white socks.",
      },
      {
        kind: "prose",
        heading: "Where to buy it",
        paragraphs: [
          "Uniform and books are sold from the school store in Baisakh. Sweaters and PE kit can be bought during the year from the store on working days, from 10:00 am to 2:00 pm. Please write your child's name and class inside every item.",
        ],
      },
      {
        kind: "prose",
        heading: "Lunch",
        paragraphs: [
          "The school canteen cooks an optional lunch for NPR 2,400 a month: dal-bhat or a light meal, vegetarian on Tuesdays. Students who do not take the canteen lunch bring tiffin from home.",
          "Please tell the class teacher and the school nurse about any food allergy or medical diet.",
        ],
      },
      {
        kind: "bullets",
        heading: "Tiffin from home",
        items: [
          "A closed, labelled box",
          "No sweets, fizzy drinks or packets of chips",
          "No nuts in a classroom where a student has a known allergy. The class teacher will tell you",
          "A water bottle, which students can refill at the water points",
        ],
      },
    ],
  },
};
