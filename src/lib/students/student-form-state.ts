// What the "Add student" form remembers between submits. A plain type with no server code, so both the
// server action and the browser form can import it.
import type { StudentErrorCode } from './student-schemas';
import type { StudentDbError } from './student-rpc';

export type StudentFormValues = {
  name: string;
  parentName: string;
  parentPhone: string;
  batchId: string;
  groupId?: string;
};

export type StudentFormState = {
  error: StudentErrorCode | StudentDbError | null;
  duplicateNames: string[]; // not empty means: show the "same student?" warning
  values: StudentFormValues; // the person's own input, given back so nothing is lost
};

export const EMPTY_STUDENT_FORM: StudentFormState = {
  error: null,
  duplicateNames: [],
  values: { name: '', parentName: '', parentPhone: '', batchId: '' },
};
