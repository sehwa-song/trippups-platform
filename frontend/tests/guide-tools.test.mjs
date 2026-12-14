import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { courseMapUrl, filterGuide, guideCourses, guidePlaces, readGuideSaved } from '../src/features/guide/guide.ts'
import { emptyTools, budgetSummary, readTools } from '../src/features/tools/travelTools.ts'
import { dayRouteUrl, naverPlaceUrl } from '../src/features/travel/mapLinks.ts'

const filters = { query: '', area: '', kind: '', indoor: false, solo: false, vegetarian: false, savedOnly: false }
test('Imported guide keeps source dates, usable coordinates, local photo licenses and complete course references', () => {
  assert.equal(guidePlaces.length, 101); assert.equal(guideCourses.length, 2)
  assert.equal(new Set(guidePlaces.map(p=>p.id)).size, guidePlaces.length)
  for (const place of guidePlaces) {
    assert.ok(place.name.trim() && place.latitude >= 33 && place.longitude >= 124)
    assert.match(place.checkedOn, /^20\d{2}-\d{2}-\d{2}$/)
    assert.ok(place.sources.length > 0 && place.sources.every(url=>url.startsWith('https://')))
    if (place.image) { assert.ok(place.image.license && place.image.author); assert.ok(existsSync(new URL(`../public${place.image.src}`, import.meta.url))) }
  }
  for (const course of guideCourses) { assert.ok(course.placeIds.every(id=>guidePlaces.some(p=>p.id===id))); assert.ok(courseMapUrl(course).startsWith('https://www.google.com/maps/dir/')) }
})
test('Guide search combines region, words, verified conditions and saved subset; storage rejects invalid values', () => {
  assert.ok(filterGuide(guidePlaces, {...filters,area:'sinchon'}, []).every(p=>p.area==='sinchon'))
  assert.ok(filterGuide(guidePlaces, {...filters,indoor:true,kind:'food'}, []).every(p=>p.indoor===true && p.kind==='food'))
  assert.ok(filterGuide(guidePlaces, {...filters,solo:true}, []).every(p=>p.solo===true))
  assert.equal(filterGuide(guidePlaces, {...filters,query:'존재하지않는장소'}, []).length, 0)
  const id=guidePlaces[0].id
  assert.deepEqual(filterGuide(guidePlaces,{...filters,savedOnly:true},[id]).map(p=>p.id),[id])
  assert.deepEqual(readGuideSaved(JSON.stringify([id,id,'removed'])),[id])
  assert.throws(()=>readGuideSaved('{}')); assert.throws(()=>readGuideSaved('[1]'))
})
test('Travel preparation persists checks, custom items and notes; corrupt shapes do not become saved state', () => {
  const value=emptyTools(); value.items[0].checked=true; value.note='체크인 15시'; value.items.push({id:'custom-1',text:'카메라',checked:false,group:'나의 준비'})
  assert.deepEqual(readTools(JSON.stringify(value)),value)
  assert.equal(emptyTools().items[0].checked,false)
  for (const bad of [{...value,version:2},{...value,items:[value.items[0],value.items[0]]},{...value,note:'x'.repeat(1001)},{...value,items:[{...value.items[0],checked:'yes'}]}]) assert.throws(()=>readTools(JSON.stringify(bad)))
})
test('Budget totals use whole-group costs, round individual shares up and detect invalid amounts', () => {
  const budget={people:3,days:2,limit:100000,costs:{stay:100000,transport:20000,food:40000,activity:0,other:1}}
  assert.deepEqual(budgetSummary(budget),{total:160001,perPerson:53334,daily:26667,remaining:-60001})
  for (const change of [{people:0},{people:1.5},{days:31},{costs:{...budget.costs,food:-1}},{limit:NaN}]) assert.throws(()=>budgetSummary({...budget,...change}))
})
test('Map links encode Korean names and preserve ordered itinerary endpoints and waypoints', () => {
  const place={name:'서울 & 골목',latitude:37.5,longitude:127}
  assert.equal(new URL(naverPlaceUrl(place)).searchParams.get('title'),place.name)
  assert.ok(naverPlaceUrl({...place,latitude:null}).includes('/search/'))
  const visits=[1,2,3].map(n=>({place:{...place,latitude:37+n/100,longitude:127+n/100}}))
  assert.equal(dayRouteUrl([visits[0]]),null)
  const url=new URL(dayRouteUrl(visits)); assert.equal(url.searchParams.get('origin'),'37.01,127.01'); assert.equal(url.searchParams.get('destination'),'37.03,127.03'); assert.equal(url.searchParams.get('waypoints'),'37.02,127.02')
})
