// Isolated PGlite seed before record triggers are installed.
export const seed = `
insert into records(id,hiker_id,activity_date,distance_km,elevation_gain,verified,record_status)
select 60000+i,8,date '2019-12-30'+7*i,50,0,true,'verified' from generate_series(0,51)i where i<>26
union all select 61000+i,7,(date '2021-01-01'+i*interval '1 month')::date,200,5000,true,'verified' from generate_series(0,35)i where i<>17
union all select 62000+i,5,make_date(2019+i/100,1,1)+i%100,30,1000,true,'verified' from generate_series(0,499)i where i<>275;
`
export async function check(db,assert) {
  for(const [h,code,id,day,km,gain] of [
    [8,'a03',60026,'2020-07-05',50,0],
    [7,'a01',61017,'2022-06-30',200,5000],
    [5,'d01',62275,'2021-04-15',30,1000]
  ]){
    const hits=async()=> (await db.query("select earned from uhl_awards.legends($1) where code=$2",[h,'uhl-le-'+code])).rows[0].earned
    assert.equal(await hits(),null)
    await db.query("insert into records(id,hiker_id,activity_date,distance_km,elevation_gain,verified,record_status) values ($1,$2,$3,$4,$5,true,'verified')",[id,h,day,km,gain])
    assert(await hits())
    console.log(code,'gap, restoration OK')
  }
}
