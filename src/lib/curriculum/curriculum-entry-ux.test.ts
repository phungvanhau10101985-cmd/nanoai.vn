import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildCurriculumLoginReturnPath,
  buildCurriculumMobileLeadTeacherMail,
  isTeacherEducationLoginTarget,
} from './curriculum-entry-ux'

test('buildCurriculumLoginReturnPath preserves allowed curriculum query params and strips unknown/embed ones', () => {
  assert.equal(buildCurriculumLoginReturnPath('/giao-trinh'), '/giao-trinh')
  assert.equal(
    buildCurriculumLoginReturnPath('/giao-trinh', {
      tab: 'create',
      openCurriculum: 'curr_123',
      lesson: '2',
      classId: 'cls_1',
      subject: 'toan',
      grade: 'lop-8',
      view: 'classic',
      embed: '1',
      detached: '1',
      evil: 'https://evil.example',
    }),
    '/giao-trinh?tab=create&openCurriculum=curr_123&lesson=2&classId=cls_1&subject=toan&grade=lop-8&view=classic'
  )
  assert.equal(
    buildCurriculumLoginReturnPath('/giao-trinh', {
      tab: ['library', 'ignored'],
      lesson: '',
    }),
    '/giao-trinh?tab=library'
  )
  assert.equal(buildCurriculumLoginReturnPath('//evil.example/giao-trinh'), '/dashboard')
})

test('isTeacherEducationLoginTarget identifies education routes with boundary checks', () => {
  assert.equal(isTeacherEducationLoginTarget('/giao-trinh'), true)
  assert.equal(isTeacherEducationLoginTarget('/giao-trinh?tab=create'), true)
  assert.equal(isTeacherEducationLoginTarget('/tao-giao-trinh'), true)
  assert.equal(isTeacherEducationLoginTarget('/lop/123'), true)
  assert.equal(isTeacherEducationLoginTarget('/tao-bai-thi?classId=1'), true)
  assert.equal(isTeacherEducationLoginTarget('/tao-bai-tap-ve-nha'), true)
  assert.equal(isTeacherEducationLoginTarget('/tro-choi'), true)

  assert.equal(isTeacherEducationLoginTarget('/dashboard'), false)
  assert.equal(isTeacherEducationLoginTarget('/thu-do-online'), false)
  assert.equal(isTeacherEducationLoginTarget('/site/abc'), false)
  assert.equal(isTeacherEducationLoginTarget('/giao-trinh-khac'), false)
})

test('buildCurriculumMobileLeadTeacherMail includes /giao-trinh link and escapes HTML', () => {
  const mail = buildCurriculumMobileLeadTeacherMail({
    name: 'Cô <Lan> & "Minh"',
    subject: 'Toán <8>',
    appOrigin: 'https://nanoai.vn/',
  })
  assert.match(mail.subject, /NanoAI/)
  assert.match(mail.text, /https:\/\/nanoai\.vn\/giao-trinh/)
  assert.match(mail.html, /https:\/\/nanoai\.vn\/giao-trinh/)
  assert.doesNotMatch(mail.html, /<Lan>/)
  assert.match(mail.html, /&lt;Lan&gt;/)
  assert.match(mail.html, /&amp;/)
  assert.match(mail.html, /&lt;8&gt;/)
})
