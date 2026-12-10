import { prisma } from "@/lib/prisma";
import {
  AdminAkademikManager,
  type AkademikDataProps,
} from "@/components/AdminAkademikManager";

export const dynamic = "force-dynamic";

export default async function AdminAkademikPage() {
  const [years, programs, classrooms, tutors, students] = await Promise.all([
    prisma.academicYear.findMany({
      include: { _count: { select: { classrooms: true } } },
      orderBy: [{ isActive: "desc" }, { name: "desc" }],
    }),
    prisma.program.findMany({
      include: { subjects: { orderBy: [{ category: "desc" }, { code: "asc" }] } },
      orderBy: { code: "asc" },
    }),
    prisma.classroom.findMany({
      include: {
        program: true,
        academicYear: true,
        waliTutor: { include: { user: true } },
        enrollments: {
          include: { student: { include: { user: true } } },
          orderBy: { student: { user: { name: "asc" } } },
        },
        teachingAssignments: {
          include: { subject: true, tutor: { include: { user: true } } },
          orderBy: { subject: { name: "asc" } },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.tutorProfile.findMany({
      include: { user: true },
      orderBy: { user: { name: "asc" } },
    }),
    prisma.studentProfile.findMany({
      include: {
        user: true,
        enrollments: { include: { classroom: true } },
      },
      orderBy: { user: { name: "asc" } },
    }),
  ]);

  const payload: AkademikDataProps = {
    years: years.map((y) => ({
      id: y.id,
      name: y.name,
      semester: y.semester,
      isActive: y.isActive,
      classroomCount: y._count.classrooms,
    })),
    programs: programs.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      equivalentLevel: p.equivalentLevel,
      phases: p.phases,
      jpMinutes: p.jpMinutes,
      registrationFee: p.registrationFee,
      monthlyFee: p.monthlyFee,
      isActive: p.isActive,
      subjects: p.subjects,
    })),
    classrooms: classrooms.map((c) => ({
      id: c.id,
      name: c.name,
      phase: c.phase,
      gradeLevel: c.gradeLevel,
      programId: c.programId,
      programName: c.program.name,
      academicYearLabel: `${c.academicYear.name} (${c.academicYear.semester})`,
      waliTutorId: c.waliTutorId,
      waliTutorName: c.waliTutor?.user.name ?? null,
      enrollments: c.enrollments.map((e) => ({
        id: e.id,
        studentId: e.studentId,
        studentName: e.student.user.name,
        nisn: e.student.nisn,
        fundingType: e.student.fundingType,
      })),
      teachingAssignments: c.teachingAssignments.map((ta) => ({
        id: ta.id,
        subjectId: ta.subjectId,
        subjectName: ta.subject.name,
        subjectCode: ta.subject.code,
        tutorId: ta.tutorId,
        tutorName: ta.tutor.user.name,
      })),
    })),
    tutors: tutors.map((t) => ({
      id: t.id,
      name: t.user.name,
      email: t.user.email,
      phone: t.user.phone ?? "",
      isActive: t.user.isActive,
      nuptk: t.nuptk ?? "",
      education: t.education,
      specialization: t.specialization,
      bio: t.bio,
    })),
    students: students.map((s) => ({
      id: s.id,
      name: s.user.name,
      email: s.user.email,
      phone: s.user.phone ?? "",
      nisn: s.nisn,
      nik: s.nik,
      birthPlace: s.birthPlace,
      birthDate: s.birthDate,
      motherName: s.motherName,
      address: s.address,
      fundingType: s.fundingType,
      status: s.status,
      classrooms: s.enrollments.map((e) => e.classroom.name),
    })),
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Master Data Kurikulum Merdeka Kesetaraan
        </p>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Data Induk Akademik & Rombel
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola Tahun Ajaran, Program & Mata Pelajaran (Umum/P5), Rombel beserta
          pemetaan Tutor pengampu, serta Direktori Warga Belajar standar Dapodik.
        </p>
      </div>

      <AdminAkademikManager data={payload} />
    </div>
  );
}
