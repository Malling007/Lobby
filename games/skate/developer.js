// Loaded only after a developer launch. Collection never restores test flags in normal play.
const SkateDeveloper = (() => {
  function create(data, saved, items, fresh) {
    const { progress, career } = data
    const test = (data.test = saved.test || { all: false, unlimited: false, items: {}, blocked: [] })
    const xpFor = (level) => (level - 1) * (80 + 10 * level)
    function unlock() {
      Object.assign(test, { all: true, unlimited: true, items: {}, blocked: [] })
      career.xp = Math.max(career.xp, xpFor(100))
      career.contracts.forEach((row) => Object.assign(row, { step: 5, value: 0 }))
      progress.unlocked = Progress.medals.map((m) => m.name)
    }
    if (!saved.test && !fresh) unlock()
    if (test.all && Number.isInteger(saved.career?.active) && Career.brands[saved.career.active])
      career.active = saved.career.active

    const inventory = Object.entries(items).flatMap(([slot, list]) =>
      Gear.stickers.slice(1).includes(slot)
        ? []
        : list
            .slice(1)
            .map((item, i) => ({ slot, index: i + 1, id: slot + ':' + (i + 1), name: item.name })),
    )
    function setItem(slot, index, enabled) {
      test.items[slot + ':' + index] = enabled
      if (enabled) return
      for (const key of slot === 'sticker' ? Gear.stickers : [slot]) {
        if (data[key].selected === index) {
          data[key].selected = 0
          delete data.colors[key]
        }
      }
    }
    const goals = Progress.goals.flatMap((row, i) =>
      row.map((goal, j) => ({
        id: i + ':' + j,
        label: ['Easy', 'Medium', 'Hard'][i] + ' · ' + Lang.t(goal.label),
        row: i,
        index: j,
      })),
    )
    function describe(profile) {
      return [
        { id: 'all', label: 'Unlock everything' },
        { id: 'unlimited', label: 'Unlimited coins', value: test.unlimited },
        { id: 'coins', label: 'Coins', value: data.coins, max: 999999999 },
        { id: 'xp', label: 'XP', value: career.xp, max: 999999999 },
        { id: 'level', label: 'Level', value: Career.rank(career.xp).level, min: 1, max: 100 },
        {
          id: 'item',
          label: 'Item',
          actions: ['Unlock', 'Lock'],
          options: inventory.map((o) => ({
            id: o.id,
            label:
              o.slot +
              ' · ' +
              o.name +
              ' (' +
              o.index +
              ')' +
              (profile.owns(o.slot, o.index) ? ' ✓' : ''),
          })),
        },
        {
          id: 'challenge',
          label: 'Challenge',
          actions: ['Complete', 'Reset'],
          options: goals.map((g) => ({
            id: g.id,
            label: g.label + (progress.active[g.row].index === g.index ? ' • active' : ''),
          })),
        },
        {
          id: 'medal',
          label: 'Achievement',
          actions: ['Unlock', 'Reset'],
          options: Progress.medals.map((m) => ({
            id: m.name,
            label: m.name + (progress.unlocked.includes(m.name) ? ' ✓' : ''),
          })),
        },
        {
          id: 'sponsor',
          label: 'Sponsor contract',
          actions: ['Complete', 'Reset'],
          options: Career.brands.map((b, i) => ({
            id: String(i),
            label: b.name + ' · ' + career.contracts[i].step + '/5',
          })),
        },
      ]
    }
    function apply({ id, value, action }, profile) {
      const field = describe(profile).find((c) => c.id === id)
      if (!field) throw Error()
      if (
        typeof field.value === 'number' &&
        (!Number.isSafeInteger(value) || value < (field.min ?? 0) || value > field.max)
      )
        throw Error()
      if (
        field.options &&
        (!field.actions.includes(action) || !field.options.some((o) => o.id === value))
      )
        throw Error()
      switch (id) {
        case 'all':
          return unlock()
        case 'unlimited':
          test.unlimited = value === true
          break
        case 'coins':
          data.coins = value
          test.unlimited = false
          break
        case 'xp':
        case 'level':
          career.xp = id === 'xp' ? value : xpFor(value)
          if (!profile.sponsorsOpen) career.active = null
          break
        case 'item': {
          const item = inventory.find((o) => o.id === value)
          setItem(item.slot, item.index, action === 'Unlock')
          break
        }
        case 'medal': {
          const m = Progress.medals.find((m) => m.name === value)
          progress.unlocked = progress.unlocked.filter((name) => name !== value)
          test.blocked = test.blocked.filter((name) => name !== value)
          if (action === 'Unlock') progress.unlocked.push(value)
          else test.blocked.push(value)
          if (m.slot) setItem(m.slot, m.index, action === 'Unlock')
          break
        }
        case 'challenge': {
          const { row, index } = goals.find((g) => g.id === value)
          const complete = action === 'Complete'
          progress.active[row] = {
            index: (index + Number(complete)) % Progress.goals[row].length,
            value: 0,
          }
          if (complete) {
            progress.stats.goals++
            profile.earn(100)
            career.xp += 100
            Progress.check(data, () => {})
          }
          break
        }
        case 'sponsor': {
          const complete = action === 'Complete'
          const row = career.contracts[value]
          if (complete) career.xp += 100 * (5 - row.step)
          Object.assign(row, { step: complete ? 5 : 0, value: 0 })
          for (const goal of Career.brands[value].goals) setItem(goal.slot, goal.index, complete)
          break
        }
      }
    }
    function register(profile, refresh) {
      window.Lobby.registerDeveloperControls(async (command) => {
        if (command) {
          apply(command, profile)
          profile.save()
          refresh()
          const success = await SkatePlatform.flush()
          if (success === false || success === null) throw Error()
        }
        return describe(profile)
      })
    }
    return { register }
  }
  return { create }
})()
