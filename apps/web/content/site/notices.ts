import type { Notice } from "./types";

/**
 * Notices and events, as the office posts them. Events have the day they
 * happen; notices only the day they were posted. Sample content for BMC
 * School, to be replaced by the school's own.
 */
export const NOTICES: Notice[] = [
  {
    slug: "admissions-2084-open",
    important: true,
    title: "Admissions for the 2084 session are open",
    date: "2026-12-16",
    category: "Notice",
    body: [
      "Applications for the 2084 school year are open from 1 Poush to 23 Magh 2083 for Nursery to Grade 9 and for Grade 11 (Science and Management). The session starts on 1 Baisakh 2084.",
      "Apply online from the Admissions page, or collect a form from the admissions office on any working day. The entrance test for Grades 2 to 9 is on 27 Poush, and results are posted on 6 Magh. Selected students must enrol by 23 Magh.",
      "Tours of the campus run on Fridays at 10:00 until the end of Magh. For other days, call the admissions office on 01-4372412.",
    ],
  },
  {
    slug: "entrance-test-2084",
    title: "Entrance test and interviews for the 2084 session",
    date: "2026-12-17",
    category: "Event",
    eventDate: "2027-01-11",
    time: "10:00",
    place: "School hall",
    body: [
      "Applicants to Grades 2 to 9 sit a written test in English, mathematics and Nepali on 27 Poush. It lasts 90 minutes. Candidates should arrive by 9:30 am with a pencil, a pen and the admit card sent by email.",
      "Applicants to Nursery, LKG, UKG and Grade 1 do not sit a test. The school will call each family to set a time for a short interview, where the child plays with a teacher and the parents meet the pre-primary or primary coordinator.",
      "Grade 11 applicants need their SEE grade sheet and sit a short test on 1 Magh. The time will be sent by email.",
    ],
  },
  {
    slug: "second-terminal-results",
    title: "Second terminal results and report cards",
    date: "2026-12-14",
    category: "Notice",
    body: [
      "Results of the second terminal exam, held in Mangsir, are ready. Report cards will be handed to parents at the parent-teacher meeting on 12 Poush. They will not be sent home with students.",
      "A parent who wants to see a marked answer sheet can ask the examination office within seven days of the meeting. Re-checking of marks is done only in the presence of the subject teacher.",
      "Accounts staff will be at the meeting from 10:00 am for any questions about fees.",
    ],
  },
  {
    slug: "parent-teacher-meeting-poush",
    title: "Parent-teacher meeting after the second terminal",
    date: "2026-12-14",
    category: "Event",
    eventDate: "2026-12-27",
    time: "10:00",
    place: "Classrooms of each section",
    body: [
      "Class teachers will meet each family for about ten minutes to go through the report card, attendance and the next steps for the child. Pre-primary and Grades 1 to 5 meet from 10:00 am. Grades 6 to 12 meet from 12:00 noon.",
      "Please bring the student's diary and the fee receipts. If you cannot come, tell the class teacher through the diary before Thursday and another time will be set.",
    ],
  },
  {
    slug: "winter-break-2083",
    title: "Winter break and reopening",
    date: "2026-12-12",
    category: "Notice",
    body: [
      "The school will close for the winter break from 18 Poush (2 January 2027) and reopen on Sunday 3 Magh (17 January 2027). The office will be open on working days during the break, from 10:00 am to 3:00 pm.",
      "Holiday homework is written in the diary of every student from Grade 1 to Grade 10. Grade 10 students have extra classes after the break, described in a separate notice.",
      "From the reopening day, the winter uniform with the navy sweater is required.",
    ],
  },
  {
    slug: "see-preparation-classes",
    title: "SEE preparation classes for Grade 10",
    date: "2026-12-09",
    category: "Notice",
    body: [
      "From 3 Magh, Grade 10 students stay until 4:45 pm on Sunday to Thursday for revision classes in English, mathematics, science, Nepali and social studies. There is no extra fee.",
      "A pre-board exam in all subjects runs from 20 Falgun. The SEE itself is held in Chaitra, and the Education Board will announce the dates. Admit cards are given out by the school.",
      "Parents of students who scored below 40% in the second terminal will be called by the secondary coordinator before the break.",
    ],
  },
  {
    slug: "bus-route-change-chabahil",
    title: "Change to the Chabahil to Gaushala bus route",
    date: "2026-12-08",
    category: "Notice",
    body: [
      "From 3 Magh the Chabahil to Gaushala bus will stop at Gaushala chowk, not at the old stop near the temple. The morning pick-up times do not change.",
      "Students who used the old stop should use the chowk. The helper will wait there for five minutes at each stop and will not leave a child alone at a stop.",
      "Questions can be sent to the transport in-charge, Hari Bahadur Khadka, on 985-1023456.",
    ],
  },
  {
    slug: "lost-property-and-uniform-store",
    title: "Lost property and the uniform store",
    date: "2026-12-05",
    category: "Notice",
    body: [
      "Items found around the school, such as sweaters, water bottles, lunch boxes and PE kit, are kept in the main office. Anything not collected by 30 Poush will be given to a charity.",
      "Please write the child's name and class inside each sweater, bag and bottle. The uniform store is open on working days from 10:00 am to 2:00 pm for sweaters and PE kit. New students can buy uniforms and books in Baisakh.",
    ],
  },
  {
    slug: "sports-week-2083",
    title: "Sports week",
    date: "2026-11-10",
    category: "Event",
    eventDate: "2026-11-23",
    time: "9:30",
    place: "School ground",
    body: [
      "Sports week ran from 7 to 12 Mangsir. Koshi, Gandaki, Karnali and Mahakali competed in athletics, football, basketball, volleyball, table tennis, chess and taekwondo.",
      "The prizes were given by the principal on the last day. Thank you to the parents who came to cheer, and to the teachers who judged and kept the scores.",
    ],
  },
  {
    slug: "grade-10-tour-and-farewell",
    title: "Grade 10 educational tour and farewell",
    date: "2026-11-02",
    category: "Event",
    eventDate: "2027-02-18",
    time: "6:00",
    place: "School gate",
    body: [
      "Grade 10 students will go on a three-day educational tour to Pokhara and Lumbini from 6 to 8 Falgun. The tour fee covers transport, food and entry tickets. Parents must sign the consent form before 20 Magh.",
      "Two teachers for each section will travel with the group. The farewell programme for Grade 10 follows on 12 Falgun in the school hall.",
    ],
  },
  {
    slug: "saraswati-puja-2083",
    title: "Saraswati Puja on Basanta Panchami",
    date: "2026-12-15",
    category: "Event",
    eventDate: "2027-01-22",
    time: "9:30",
    place: "School ground",
    body: [
      "The whole school will gather for Saraswati Puja on Basanta Panchami. Pre-primary children will have their first writing ceremony, and students from every grade will bring books and pens to be blessed.",
      "Classes end at 12:00 noon that day, and students may wear yellow or their school uniform.",
    ],
  },
  {
    slug: "annual-day-2083",
    title: "Annual day",
    date: "2026-12-15",
    category: "Event",
    eventDate: "2027-02-26",
    time: "10:00",
    place: "School hall",
    body: [
      "The annual day will be held on 14 Falgun in the school hall. Students from every grade will take part in songs, dances, a short play, and the prize-giving for sports and for the year's results.",
      "Parents are invited. Please be seated by 9:45 am. The hall seats 500, so each family may bring two guests. Entry cards will be sent in the diaries in Magh.",
    ],
  },
  {
    slug: "dashain-tihar-holidays",
    title: "Dashain and Tihar holidays",
    date: "2026-10-05",
    category: "Notice",
    body: [
      "The school will be closed for Dashain and Tihar for about three weeks, from the first day of Ghatasthapana until after Bhai Tika. The exact dates are written in the diary calendar.",
      "Holiday homework has been written in the diaries. Fees for Asoj and Kartik can be paid at the accounts office or by bank deposit before the break.",
    ],
  },
];
