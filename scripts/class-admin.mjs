// For the teacher, on the classroom laptop. It works while the hub is running.
//
//   node scripts/class-admin.mjs teacher-key              shows the key for a teacher account
//   node scripts/class-admin.mjs reset-password <email>   sets and shows a new password
//   node scripts/class-admin.mjs backup <file>            copies the class database

import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { hashSecret } from '../api/classroom.js'
import { isInsideProject, newCode, openDb, teacherKey } from '../api/classroom-db.js'

const [command, value] = process.argv.slice(2)

const fail = (message) => {
  console.error(message)
  process.exitCode = 1
}

function withDb(work) {
  teacherKey() // makes the folder on the first use
  const db = openDb()
  return Promise.resolve(work(db)).finally(() => db.close())
}

if (command === 'teacher-key') {
  console.log(`Teacher key: ${teacherKey().key}`)
} else if (command === 'reset-password' && value) {
  await withDb(async (db) => {
    const teacher = db.teacherByEmail(value.trim().toLowerCase())
    if (!teacher) return fail('No teacher account uses that email.')
    const password = newCode() + newCode()
    db.setTeacherPassword(teacher.id, await hashSecret(password))
    console.log(`New password for ${teacher.name}: ${password}`)
    console.log('Write it down now; it is not shown again. Every device of this teacher is logged out.')
  })
} else if (command === 'backup' && value) {
  const file = resolve(value)
  if (isInsideProject(file)) fail('Choose a place outside the project folder: the copy holds the names and progress of students.')
  else if (existsSync(file)) fail('That file already exists. Choose another name.')
  else {
    await withDb((db) => {
      try {
        db.backup(file)
        console.log(`Saved a copy to ${file}. It holds the names and progress of students, so keep it safe.`)
      } catch (error) {
        fail(`No copy was made: ${error.message}. Does that folder exist?`)
      }
    })
  }
} else {
  fail(`Use one of these:
  node scripts/class-admin.mjs teacher-key
  node scripts/class-admin.mjs reset-password <email>
  node scripts/class-admin.mjs backup <file>`)
}
