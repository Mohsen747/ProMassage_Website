import type { Student, StudentListItem, StudentProfile } from "@/modules/academy/types/student";
import type { ProfileUpdateInput, SignupInput } from "@/modules/academy/validators/studentSchema";
import * as studentRepository from "@/modules/academy/repositories/studentRepository";
import { hashPassword } from "@/shared/auth/password";
import { AcademyError, NotFoundError } from "@/modules/academy/constants/errors";

// Student account logic (shared auth signup + /account/profile + admin views).
// Password hashing lives in the shared auth layer; the plain password is hashed
// here and never reaches the repository or the database in cleartext.

export async function registerStudent(input: SignupInput): Promise<Student> {
  const existing = await studentRepository.findStudentByEmail(input.email);
  if (existing) throw new AcademyError("Email already registered", "EMAIL_TAKEN");

  const passwordHash = await hashPassword(input.password);
  return studentRepository.createStudent({
    email: input.email,
    passwordHash,
    firstName: input.firstName,
    lastName: input.lastName,
    phone: input.phone ?? null,
  });
}

export async function getStudentProfile(id: string): Promise<StudentProfile> {
  const profile = await studentRepository.getStudentProfile(id);
  if (!profile) throw new NotFoundError("Student");
  return profile;
}

/** Fresh student record straight from the DB (for /account/profile display). */
export async function getStudent(id: string): Promise<Student> {
  const student = await studentRepository.findStudentById(id);
  if (!student) throw new NotFoundError("Student");
  return student;
}

export async function updateProfile(id: string, input: ProfileUpdateInput): Promise<Student> {
  return studentRepository.updateStudent(id, {
    firstName: input.firstName,
    lastName: input.lastName,
    phone: input.phone ?? null,
  });
}

export async function listStudents(): Promise<StudentListItem[]> {
  return studentRepository.findAllStudents();
}
