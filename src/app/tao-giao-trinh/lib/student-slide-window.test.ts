import assert from 'node:assert/strict'
import test from 'node:test'
import {
  __resetScreenDetailsCacheForTest,
  openStudentSlidePopup,
  shareStudentWindowOnExternalDisplay,
  STUDENT_SLIDE_CURRICULUM_PATH,
  STUDENT_WINDOW_NAME_CURRICULUM,
  warmDisplayPermission,
  windowIsOnBox,
} from './student-slide-window'

type GlobalBag = typeof globalThis & {
  window?: unknown
  navigator?: unknown
  screen?: unknown
}

function withBrowserEnv(
  env: {
    window?: Record<string, unknown>
    navigator?: Record<string, unknown>
    screen?: Record<string, unknown>
  },
  fn: () => void | Promise<void>
): Promise<void> {
  const g = globalThis as GlobalBag
  const prevWindow = g.window
  const prevNavigator = g.navigator
  const prevScreen = g.screen
  const hadWindow = 'window' in g
  const hadNavigator = 'navigator' in g
  const hadScreen = 'screen' in g

  __resetScreenDetailsCacheForTest()
  const baseWindow = {
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    ...env.window,
  }
  Object.defineProperty(g, 'window', { value: baseWindow, configurable: true, writable: true })
  Object.defineProperty(g, 'navigator', { value: env.navigator ?? {}, configurable: true, writable: true })
  Object.defineProperty(g, 'screen', { value: env.screen ?? {}, configurable: true, writable: true })

  return Promise.resolve()
    .then(fn)
    .finally(() => {
      __resetScreenDetailsCacheForTest()
      if (hadWindow) Object.defineProperty(g, 'window', { value: prevWindow, configurable: true, writable: true })
      else Reflect.deleteProperty(g, 'window')
      if (hadNavigator) Object.defineProperty(g, 'navigator', { value: prevNavigator, configurable: true, writable: true })
      else Reflect.deleteProperty(g, 'navigator')
      if (hadScreen) Object.defineProperty(g, 'screen', { value: prevScreen, configurable: true, writable: true })
      else Reflect.deleteProperty(g, 'screen')
    })
}

const LAPTOP_SCREEN = {
  availLeft: 0,
  availTop: 0,
  availWidth: 1366,
  availHeight: 728,
  isPrimary: true,
  isInternal: true,
}

const TV_SCREEN = {
  availLeft: 1366,
  availTop: 0,
  availWidth: 1920,
  availHeight: 1080,
  isPrimary: false,
  isInternal: false,
}

test('windowIsOnBox phân biệt đúng cửa sổ trên TV so với cửa sổ còn nằm ở laptop', () => {
  const onTv = { screenX: 1366, screenY: 0, outerWidth: 1920, outerHeight: 1080 } as unknown as Window
  const onLaptop = { screenX: 0, screenY: 0, outerWidth: 1366, outerHeight: 728 } as unknown as Window
  assert.equal(windowIsOnBox(onTv, TV_SCREEN), true)
  assert.equal(windowIsOnBox(onLaptop, TV_SCREEN), false)
})

test('openStudentSlidePopup luôn mở popup=yes và ưu tiên tọa độ màn hình ngoài khi đã nhớ quyền', async () => {
  const openCalls: Array<[string, string, string | undefined]> = []
  const fakePopup = { closed: false } as unknown as Window

  await withBrowserEnv(
    {
      window: {
        open: (url: string, name: string, features?: string) => {
          openCalls.push([url, name, features])
          return fakePopup
        },
      },
      navigator: {
        userAgent: 'Mozilla/5.0 Chrome/130.0',
        getScreenDetails: async () => ({
          screens: [LAPTOP_SCREEN, TV_SCREEN],
          currentScreen: LAPTOP_SCREEN,
        }),
      },
      screen: {
        isExtended: true,
        availLeft: 0,
        availTop: 0,
        availWidth: 1366,
        availHeight: 728,
      },
    },
    async () => {
      warmDisplayPermission()
      await new Promise((r) => setTimeout(r, 10))
      const urlWithSync = `${STUDENT_SLIDE_CURRICULUM_PATH}?sync=abc`
      const res = openStudentSlidePopup({
        existing: null,
        urlWithSync,
        windowName: STUDENT_WINDOW_NAME_CURRICULUM,
        kind: 'curriculum',
        syncId: 'abc',
      })
      assert.equal(res.win, fakePopup)
      assert.equal(res.navigated, true)
      assert.equal(openCalls.length, 1)
      assert.equal(openCalls[0]?.[0], urlWithSync)
      assert.equal(openCalls[0]?.[1], STUDENT_WINDOW_NAME_CURRICULUM)
      assert.match(openCalls[0]?.[2] ?? '', /\bpopup=yes\b/)
      assert.match(openCalls[0]?.[2] ?? '', /\bleft=1366\b/)
      assert.match(openCalls[0]?.[2] ?? '', /\bwidth=1920\b/)
    }
  )
})

test('openStudentSlidePopup tái sử dụng cửa sổ đang mở mà không gọi window.open tạo tab mới', async () => {
  let openCount = 0
  const existing = {
    closed: false,
    location: {
      pathname: STUDENT_SLIDE_CURRICULUM_PATH,
      search: '?sync=s1',
      href: `${STUDENT_SLIDE_CURRICULUM_PATH}?sync=s1`,
    },
  } as unknown as Window

  await withBrowserEnv(
    {
      window: {
        open: () => {
          openCount += 1
          return null
        },
      },
      screen: { isExtended: false, availWidth: 1366, availHeight: 728 },
    },
    () => {
      const res = openStudentSlidePopup({
        existing,
        urlWithSync: `${STUDENT_SLIDE_CURRICULUM_PATH}?sync=s1`,
        windowName: STUDENT_WINDOW_NAME_CURRICULUM,
        kind: 'curriculum',
        syncId: 's1',
      })
      assert.equal(res.win, existing)
      assert.equal(res.navigated, false)
      assert.equal(openCount, 0)
    }
  )
})

test('shareStudentWindowOnExternalDisplay trả về no-display khi Windows đang để Nhân bản (1 màn hình)', async () => {
  const target = { closed: false } as unknown as Window
  await withBrowserEnv(
    {
      navigator: { userAgent: 'Mozilla/5.0 Chrome/130.0' },
      screen: { isExtended: false },
    },
    async () => {
      const result = await shareStudentWindowOnExternalDisplay(target)
      assert.equal(result, 'no-display')
    }
  )
})

test('shareStudentWindowOnExternalDisplay chỉ báo shared khi cửa sổ thật sự sang màn TV, không báo giả khi moveTo bị chặn trên tab', async () => {
  let detailsCalls = 0
  await withBrowserEnv(
    {
      navigator: {
        userAgent: 'Mozilla/5.0 Chrome/130.0',
        getScreenDetails: async () => {
          detailsCalls += 1
          return { screens: [LAPTOP_SCREEN, TV_SCREEN], currentScreen: LAPTOP_SCREEN }
        },
      },
      screen: { isExtended: true },
    },
    async () => {
      // Case 1: tab bị Chrome chặn moveTo -> tọa độ vẫn ở laptop (0,0) -> phải báo 'failed'
      const stuckTab = {
        closed: false,
        screenX: 0,
        screenY: 0,
        outerWidth: 1366,
        outerHeight: 728,
        location: { href: 'https://nanoai.vn/giao-trinh/xem-slide' },
        document: { documentElement: { requestFullscreen: async () => { throw new Error('blocked') } } },
        focus: () => {},
        moveTo: () => {},
        resizeTo: () => {},
      } as unknown as Window
      const stuckResult = await shareStudentWindowOnExternalDisplay(stuckTab)
      assert.equal(stuckResult, 'failed')
      assert.equal(detailsCalls, 1)

      // Case 2: popup thật cho phép moveTo sang TV -> tọa độ cập nhật sang 1366 -> báo 'shared'
      const movableState = {
        closed: false,
        screenX: 0,
        screenY: 0,
        outerWidth: 1366,
        outerHeight: 728,
        location: { href: 'https://nanoai.vn/giao-trinh/xem-slide' },
        document: { documentElement: { requestFullscreen: async () => { throw new Error('needs gesture') } } },
        focus: () => {},
        moveTo(x: number, y: number) {
          movableState.screenX = x
          movableState.screenY = y
        },
        resizeTo(w: number, h: number) {
          movableState.outerWidth = w
          movableState.outerHeight = h
        },
      }
      const movablePopup = movableState as unknown as Window
      const movedResult = await shareStudentWindowOnExternalDisplay(movablePopup)
      assert.equal(movedResult, 'shared')
    }
  )
})

test('shareStudentWindowOnExternalDisplay không báo shared giả khi requestFullscreen chạy trên about:blank chưa di chuyển', async () => {
  await withBrowserEnv(
    {
      navigator: {
        userAgent: 'Mozilla/5.0 Chrome/130.0',
        getScreenDetails: async () => ({
          screens: [LAPTOP_SCREEN, TV_SCREEN],
          currentScreen: LAPTOP_SCREEN,
        }),
      },
      screen: { isExtended: true },
    },
    async () => {
      let fsCalled = false
      const blankStuck = {
        closed: false,
        screenX: 0,
        screenY: 0,
        outerWidth: 1366,
        outerHeight: 728,
        location: { href: 'about:blank' },
        document: {
          documentElement: {
            requestFullscreen: async () => {
              fsCalled = true
            },
          },
        },
        focus: () => {},
        moveTo: () => {},
        resizeTo: () => {},
      } as unknown as Window
      const res = await shareStudentWindowOnExternalDisplay(blankStuck)
      assert.equal(fsCalled, false)
      assert.equal(res, 'failed')
    }
  )
})
