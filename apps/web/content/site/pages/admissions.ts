import { PHOTOS } from "../photos";
import type { Page } from "../types";

export const ADMISSIONS_PAGES: Record<string, Page> = {
  "/admissions": {
    title: "Admissions",
    navTitle: "Overview",
    lead: "Forms for the 2084 session are open from 1 Poush to 23 Magh 2083. The session starts on 1 Baisakh 2084.",
    blocks: [
      {
        kind: "prose",
        heading: "What is open for 2084",
        paragraphs: [
          "We admit new children into Nursery, LKG, UKG and Grade 1 each year. Grades 2 to 9 take new students where a seat is free in the section. Grade 11 opens to students from any school once the SEE results are out, in both the Science and Management streams.",
          "Sections have at most 32 students, 24 in pre-primary, so seats are limited. Grade 12 seats are rare and go only to students who completed Grade 11 in another school under the NEB.",
        ],
      },
      {
        kind: "figures",
        heading: "Admissions at a glance",
        items: [
          { value: "1 Poush", label: "Online forms open, 2083" },
          {
            value: "27 Poush",
            label: "Entrance test for Grades 2 to 9, at 10:00",
          },
          { value: "6 Magh", label: "Results posted on the notices page" },
          { value: "23 Magh", label: "Last day to apply and to enrol" },
        ],
      },
      {
        kind: "list",
        heading: "The steps in brief",
        style: "steps",
        items: [
          {
            title: "Apply",
            text: "Online, or with a paper form from the admissions office.",
          },
          {
            title: "Send the documents",
            text: "Photos of the papers listed on the how to apply page, or the originals at the office.",
          },
          {
            title: "Entrance test or interview",
            text: "A written test for Grades 2 to 9. An interview for Nursery to Grade 1, where the child plays and we meet the family.",
          },
          {
            title: "Result",
            text: "Selected students are listed on the notices page, and we call each family.",
          },
          {
            title: "Enrolment",
            text: "Pay the admission fee, show the original documents, and collect the uniform and book lists.",
          },
        ],
      },
      {
        kind: "list",
        heading: "Where to go next",
        style: "points",
        items: [
          {
            title: "How to apply",
            href: "/admissions/how-to-apply",
            icon: "report",
            text: "Steps, documents, key dates and age limits.",
          },
          {
            title: "Fees",
            href: "/admissions/fees",
            icon: "coins",
            text: "Admission, annual charge, tuition by grade, transport and lunch.",
          },
          {
            title: "Scholarships",
            href: "/admissions/scholarships",
            icon: "graduation",
            text: "Seats set aside by law, merit, sport and arts, and staff children.",
          },
          {
            title: "Visit the school",
            href: "/admissions/visit",
            icon: "compass",
            text: "Tours on Fridays at 10:00 and how to find us.",
          },
          {
            title: "Questions and answers",
            href: "/admissions/faq",
            icon: "chats",
            text: "What parents in Kathmandu ask us most often.",
          },
        ],
      },
      {
        kind: "action",
        heading: "Talk to the admissions office",
        text: "Call 01-4372412 on a working day, or write to admissions@bmcschool.edu.np. Sarita Maharjan and her team will help with any step.",
        link: { href: "/contact", label: "Contact the office" },
      },
    ],
  },

  "/admissions/how-to-apply": {
    title: "How to apply",
    lead: "Five steps from the form to the first day. The 2084 session starts on 1 Baisakh 2084.",
    blocks: [
      {
        kind: "list",
        style: "steps",
        items: [
          {
            title: "Apply online or collect a form",
            text: "Use the Apply online link on this site, or take a paper form from the admissions office. Both ask for the same details. Forms are open from 1 Poush until 23 Magh 2083.",
          },
          {
            title: "Send the documents",
            text: "Upload photos of the documents listed below with the online form, or hand the papers in at the office. Bring the originals when you enrol.",
          },
          {
            title: "Entrance test or interview",
            text: "Grades 2 to 9 sit a written test in English, mathematics and Nepali on 27 Poush at 10:00. Nursery to Grade 1 have an interview: the child plays with a teacher and we meet the family. Grade 11 applicants sit a short test as well.",
          },
          {
            title: "Result",
            text: "Results are posted on the notices page on 6 Magh and sent by email. We also phone the families of selected students.",
          },
          {
            title: "Enrolment",
            text: "Pay the admission fee by 23 Magh and show the original documents. Uniform and books are sold from the school store in Baisakh.",
          },
        ],
      },
      {
        kind: "action",
        heading: "Ready to start",
        text: "The online form takes about ten minutes. You can save it and finish it later.",
        link: { href: "/apply", label: "Apply online" },
      },
      {
        kind: "bullets",
        heading: "Documents to bring",
        items: [
          "Birth certificate, or a parent's Nepali citizenship copy for older children",
          "Transfer certificate from the previous school (not needed for Nursery)",
          "Character certificate from the previous school",
          "The last report card",
          "Two recent passport-size photographs",
          "A parent or guardian's citizenship copy",
          "SEE grade sheet, for Grade 11 applicants",
        ],
      },
      {
        kind: "table",
        heading: "Key dates",
        intro: "For the session that begins in Baisakh 2084.",
        columns: ["Step", "Date"],
        rows: [
          ["Online forms open", "1 Poush 2083 (16 December 2026)"],
          ["Entrance test, 10:00", "27 Poush 2083 (11 January 2027)"],
          ["Results posted", "6 Magh 2083 (20 January 2027)"],
          [
            "Applications and enrolment close",
            "23 Magh 2083 (6 February 2027)",
          ],
          ["New session begins", "1 Baisakh 2084 (14 April 2027)"],
        ],
      },
      {
        kind: "table",
        heading: "Age and eligibility",
        intro: "A child must have reached the age shown by 1 Baisakh 2084.",
        columns: ["Grade", "Age on 1 Baisakh 2084", "How we assess"],
        rows: [
          [
            "Nursery",
            "3 years or more",
            "Interview: child plays, we meet the family",
          ],
          [
            "LKG and UKG",
            "4 and 5 years",
            "Interview: child plays, we meet the family",
          ],
          [
            "1",
            "5 years or more",
            "Interview: child plays, we meet the family",
          ],
          [
            "2 to 9",
            "6 years in Grade 2, one year more for each grade",
            "Written test in English, mathematics and Nepali, and the last report card",
          ],
          [
            "11, Science",
            "SEE GPA 2.8 or above, with C+ in science and mathematics",
            "Short test",
          ],
          ["11, Management", "SEE GPA 2.0 or above", "Short test"],
        ],
        note: "Where a child is a few weeks under age, the principal decides each case.",
      },
    ],
  },

  "/admissions/fees": {
    title: "Fees",
    lead: "Fees for the 2084 session in Nepali rupees, what they cover, and how to pay.",
    blocks: [
      {
        kind: "fees",
        eyebrow: "Tuition for the 2084 session, in Nepali rupees",
        heading: "Fees by grade",
        bands: [
          { label: "Nursery to UKG", monthly: 7500 },
          { label: "Grades 1 to 3", monthly: 8800 },
          { label: "Grades 4 and 5", monthly: 9400 },
          { label: "Grades 6 to 8", monthly: 10600 },
          { label: "Grades 9 and 10", monthly: 12200 },
          { label: "11 and 12, Science", monthly: 14800 },
          { label: "11 and 12, Management", monthly: 11200 },
        ],
        yearDiscount: 0.03,
        extras: [
          {
            title: "Admission fee",
            text: "NPR 25,000, once, when a student joins.",
          },
          {
            title: "Annual charge",
            text: "NPR 12,000 each year: library, labs, sports and insurance.",
          },
          { title: "Exam fee", text: "NPR 1,500 for each terminal exam." },
          { title: "Second child", text: "10% off tuition." },
          { title: "Lunch", text: "NPR 2,400 a month, optional." },
          {
            title: "Bus",
            text: "NPR 2,800, 3,500 or 4,200 a month, by zone.",
          },
        ],
        note: "Tuition is paid for twelve months. Uniform, books and stationery are bought separately from the school store in Baisakh.",
      },
      {
        kind: "prose",
        heading: "What a year costs: an example",
        paragraphs: [
          "A new Grade 3 student pays the admission fee of NPR 25,000, the annual charge of NPR 12,000, three exam fees of NPR 1,500 and twelve months of tuition at NPR 8,800. That is NPR 147,100 in the first year, and NPR 122,100 in each year after, before the bus, lunch, uniform and books.",
        ],
      },
      {
        kind: "list",
        heading: "Paying",
        style: "points",
        items: [
          {
            title: "Monthly or each quarter",
            text: "Pay tuition every month, or every three months. Tell the accounts office which you prefer.",
          },
          {
            title: "3% off for a full year",
            text: "Families who pay twelve months of tuition in Baisakh get 3% off.",
          },
          {
            title: "10% off for a second child",
            text: "The second child from the same family gets 10% off tuition.",
          },
          {
            title: "Where to pay",
            text: "At the accounts office on working days, or by bank deposit with the slip handed in. You get a numbered receipt.",
          },
        ],
      },
      {
        kind: "bullets",
        heading: "What the annual charge covers",
        items: [
          "Library membership and borrowing",
          "Materials for science and computer labs",
          "Sports equipment and inter-house matches",
          "Student accident insurance",
          "Health check-ups twice a year",
        ],
      },
      {
        kind: "prose",
        heading: "Refunds",
        paragraphs: [
          "If you withdraw before the session begins, we return the annual charge and any tuition paid, but not the admission fee. After the session begins, fees paid for the current month are not returned. Bus fees are not charged for a month your child does not use the bus, if you tell the transport in-charge before the 25th of the month before.",
        ],
      },
      {
        kind: "action",
        heading: "If fees are a worry",
        text: "At least 10% of our seats are scholarship seats. Families who need help can speak to the principal in confidence.",
        link: { href: "/admissions/scholarships", label: "See scholarships" },
      },
    ],
  },

  "/admissions/scholarships": {
    title: "Scholarships",
    lead: "At least one seat in ten is a scholarship seat. Merit, sport and arts, and staff children also get support.",
    blocks: [
      {
        kind: "list",
        heading: "Kinds of support",
        style: "points",
        items: [
          {
            title: "Scholarship seats",
            text: "The Education Regulations require private schools to give at least 10% of seats as scholarships. A committee decides each Baisakh, on need.",
          },
          {
            title: "Merit, Grade 11",
            text: "SEE GPA of 3.8 or above gets full tuition. A GPA from 3.6 to 3.79 gets half.",
          },
          {
            title: "Sport and arts",
            text: "For students who play or perform at district level or above, or show clear talent at the trial.",
          },
          {
            title: "Children of staff",
            text: "A reduction in tuition for the children of teachers and staff.",
          },
        ],
      },
      {
        kind: "table",
        heading: "What each covers",
        columns: ["Support", "What it covers", "How long it lasts"],
        rows: [
          [
            "Scholarship seat",
            "Set by the committee, from part to all of tuition",
            "One year; reviewed each Baisakh",
          ],
          [
            "Merit, SEE GPA 3.8 or above",
            "Full tuition",
            "Grades 11 and 12, if the student keeps passing",
          ],
          [
            "Merit, SEE GPA 3.6 to 3.79",
            "Half of tuition",
            "Grades 11 and 12, if the student keeps passing",
          ],
          [
            "Sport and arts",
            "Part of tuition, set at the trial",
            "One year; renewed if the student keeps taking part",
          ],
          [
            "Children of staff",
            "Part of tuition",
            "While the parent works at the school",
          ],
        ],
      },
      {
        kind: "list",
        heading: "How to apply",
        style: "steps",
        items: [
          {
            title: "Ask for the form",
            text: "Get it from the admissions office, or tick the box on the online application.",
          },
          {
            title: "Write a short letter",
            text: "Tell us about your family's situation. For a scholarship seat, add a letter from the ward office or a recent income statement.",
          },
          {
            title: "Meet the committee",
            text: "The committee meets the family in private and tells you the decision in writing.",
          },
        ],
      },
      {
        kind: "prose",
        paragraphs: [
          "Applying for support does not change a child's chance of a seat. The admissions office decides who is offered a place before the committee sees any scholarship request. Sibling discounts and the 3% discount for paying a full year are on the fees page.",
        ],
      },
      {
        kind: "action",
        heading: "Ask before you decide",
        text: "Call the accounts office on 01-4372413 or the admissions office on 01-4372412. We would rather answer the question now than have a child miss a seat.",
        link: { href: "/contact", label: "Contact the office" },
      },
    ],
  },

  "/admissions/visit": {
    title: "Visit the school",
    lead: "Tours run on Fridays at 10:00 during admissions. At other times, book with the admissions office.",
    photo: PHOTOS.hillsides,
    blocks: [
      {
        kind: "prose",
        heading: "Arranging a visit",
        paragraphs: [
          "From Poush to Magh, a tour leaves the main office every Friday at 10:00. You do not need to book. During the rest of the year, call the admissions office on 01-4372412 or write to admissions@bmcschool.edu.np and we will set a time on a working day.",
          "A visit takes about an hour. Please bring your child. We like to meet them.",
        ],
      },
      {
        kind: "list",
        heading: "What happens on a visit",
        style: "points",
        items: [
          {
            title: "A welcome",
            text: "The admissions officer meets you at the main office.",
          },
          {
            title: "A walk round",
            text: "You see classrooms, the science labs, the library, the sick bay, the canteen and the grounds.",
          },
          {
            title: "A class",
            text: "You sit in on part of a lesson in your child's grade, if the teacher agrees.",
          },
          {
            title: "A talk with a coordinator",
            text: "The coordinator for your child's stage answers questions about teaching and the school day.",
          },
          {
            title: "Forms",
            text: "You can collect an application form and have the dates explained.",
          },
        ],
      },
      {
        kind: "prose",
        heading: "How to find us",
        paragraphs: [
          "BMC School is at Budhanilkantha-3, Narayanthan, Kathmandu, below Shivapuri hill at the northern edge of the valley. Micro-buses to Budhanilkantha run from Gongabu and Chabahil. Ask for Narayanthan.",
          "There is parking for cars and motorbikes inside the gate. On school days, buses and parents' vehicles use the gate at different times, so we ask visitors to come after 10:00.",
        ],
      },
      {
        kind: "table",
        heading: "Office hours",
        columns: ["Day", "Hours"],
        rows: [
          ["Sunday to Thursday", "9:00 am to 4:00 pm"],
          ["Friday", "9:00 am to 1:30 pm"],
          ["Saturday and public holidays", "Closed"],
        ],
      },
      {
        kind: "action",
        heading: "Book a visit",
        text: "Tell us your child's grade and the day you prefer. We will confirm a time by phone.",
        link: { href: "/contact", label: "Contact the office" },
      },
    ],
  },

  "/admissions/faq": {
    title: "Questions and answers",
    navTitle: "FAQ",
    lead: "What parents in Kathmandu ask us most often before they apply.",
    blocks: [
      {
        kind: "faq",
        heading: "Applying",
        items: [
          {
            question: "What age must my child be?",
            answer: [
              "For the 2084 session, a child must be 3 years old on 1 Baisakh 2084 for Nursery, and 5 years old for Grade 1. LKG and UKG are one and two years above Nursery. If your child is a few weeks short, the principal decides each case.",
            ],
          },
          {
            question: "Is there an entrance test?",
            answer: [
              "Grades 2 to 9 sit a written test in English, mathematics and Nepali on 27 Poush at 10:00. Nursery to Grade 1 have an interview instead: the child plays with a teacher and we meet the family. Grade 11 applicants sit a short test as well.",
              "The test shows us where to place a child and who needs help. We do not use it to turn children away who meet the age and grade requirements and have a seat.",
            ],
          },
          {
            question: "Which documents do we bring?",
            answer: [
              "A birth certificate (or a parent's citizenship copy for older children), the transfer and character certificates, the last report card, two passport photos, and a copy of a parent's citizenship. Grade 11 applicants also bring the SEE grade sheet. Bring the originals when you enrol.",
            ],
          },
          {
            question: "Do we need a transfer certificate?",
            answer: [
              "Yes, for any child coming from another school, from Grade 1 up. If the previous school has not issued it yet, bring the last report card and give us the certificate within 30 days of joining.",
            ],
          },
          {
            question: "Do we need a character certificate?",
            answer: [
              "Yes, from Grade 2 up. It comes from the previous school, with the transfer certificate. It is not needed for Nursery to Grade 1.",
            ],
          },
          {
            question: "When will we hear the result?",
            answer: [
              "Results are posted on the notices page on 6 Magh and sent by email. We also phone selected families. You then have until 23 Magh to enrol.",
            ],
          },
          {
            question: "Can my child join in the middle of the year?",
            answer: [
              "Yes, if the section has a seat. The child sits the test for the grade and the class teacher plans some extra help for the first weeks. Ask the admissions office which grades have seats at the time.",
            ],
          },
        ],
      },
      {
        kind: "faq",
        heading: "Fees",
        items: [
          {
            question: "Can we pay fees in instalments?",
            answer: [
              "Yes. Pay tuition monthly or every three months. A family that pays the whole year in Baisakh gets 3% off, and the second child from a family gets 10% off tuition.",
            ],
          },
          {
            question: "Are there scholarships?",
            answer: [
              "Yes. At least 10% of seats are scholarship seats, decided each Baisakh on need. There are also merit scholarships for Grade 11, sport and arts scholarships, and support for children of staff. See the scholarships page.",
            ],
          },
        ],
      },
      {
        kind: "faq",
        heading: "Days at school",
        items: [
          {
            question: "Does the school run buses?",
            answer: [
              "Yes. Nine buses run on six routes: Maharajgunj to Baluwatar, Chabahil to Gaushala, Gongabu to Samakhushi, Tokha to Grande, Kapan to Mandikatar, and Golfutar to Hattigauda. Each bus has a driver, a woman helper, GPS tracking and a first-aid kit. The monthly fee is NPR 2,800, 3,500 or 4,200, by zone. Call the transport in-charge on 985-1023456 to check a stop near your home.",
            ],
          },
          {
            question: "Is lunch provided?",
            answer: [
              "The canteen cooks an optional lunch for NPR 2,400 a month: dal-bhat or a light meal, and vegetarian on Tuesdays. Children can also bring tiffin from home.",
            ],
          },
          {
            question: "What is the uniform and where do we buy it?",
            answer: [
              "A sky-blue shirt, navy trousers or skirt, black shoes, and a navy sweater with the school crest in winter. On PE days students wear a kit in their house colours. Uniform and books are sold at the school store in Baisakh.",
            ],
          },
          {
            question: "Is there a hostel?",
            answer: [
              "No. BMC is a day school and all students go home each afternoon.",
            ],
          },
        ],
      },
      {
        kind: "action",
        heading: "Still have a question",
        text: "Call the admissions office on 01-4372412 on a working day, or write to admissions@bmcschool.edu.np.",
        link: { href: "/contact", label: "Contact the office" },
      },
    ],
  },
};
