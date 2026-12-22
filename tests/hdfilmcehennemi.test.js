const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../providers/hdfilmcehennemi.js'), 'utf8');
const site = 'https://www.hdfilmcehennemi.is';
const iframe = 'https://hdfilmcehennemi.mobi/video/embed/test/';
const stream = 'https://media.example.test/master.m3u8';
const encoded = Buffer.from(stream).toString('base64');
const embedHtml = `function dc_test(parts) {\n let result = parts.join(''); result = atob(result);\n}\nvar s_test = dc_test(["${encoded}"]);\n tracks: [{"file":"/caption.vtt","kind":"captions","label":"Turkish"}]`;
const playlist = '#EXTM3U\n#EXT-X-MEDIA:TYPE=AUDIO,NAME="Turkish",LANGUAGE="tr",URI="tr.m3u8"\n#EXT-X-MEDIA:TYPE=AUDIO,NAME="Original",LANGUAGE="en",URI="en.m3u8"\n';

function fixture(movie) {
    const requests = [];
    const pages = new Map();
    const dom = new Map();
    const wrap = item => ({attr: key => item.attrs?.[key], text: () => item.text || '', html: () => item.html || ''});
    const cheerio = {load(body) { return selector => {
        if (typeof selector !== 'string') return selector;
        const elements = (dom.get(body) || {})[selector] || [];
        const first = wrap(elements[0] || {});
        return {...first, each: callback => elements.forEach((element,index) => callback(index,wrap(element)))};
    }; }};
    const kind = movie ? 'movie' : 'tv';
    const title = movie ? 'Example Movie' : 'Example Series';
    const id = 'tt0123456';
    const matchedPage = movie ? `${site}/example-movie/` : `${site}/dizi/example-series-izle-13/`;
    const episode = `${site}/dizi/example-series-izle-13/sezon-2/bolum-1`;
    const detail = movie ? matchedPage : episode;
    pages.set(`https://api.themoviedb.org/3/${kind}/123?api_key=placeholder&language=tr-TR&append_to_response=external_ids,alternative_titles`, {
        body:JSON.stringify({title,name:title,original_title:title,original_name:title,release_date:'2020-01-01',first_air_date:'2020-01-01',external_ids:{imdb_id:id}})
    });
    const search = `${site}/search/?q=${id}`;
    pages.set(search,{body:JSON.stringify({results:['matching-card']})});
    dom.set('matching-card',{'a':[{attrs:{href:matchedPage}}],'h4.title':[{text:title}],'.year':[{text:'2020'}],'.type':[{text:movie?'Film':'Dizi'}]});
    if (!movie) {
        pages.set(matchedPage,{body:'series-page'});
        dom.set('series-page',{'a':[
            {attrs:{href:`${site}/dizi/other-series/sezon-2/bolum-1`}},
            {attrs:{href:`${site}/dizi/example-series-izle-13/sezon-1/bolum-1`}},
            {attrs:{href:`${site}/dizi/example-series-izle-13/sezon-2/bolum-10`}},
            {attrs:{href:episode}}
        ]});
    }
    pages.set(detail,{body:'detail-page'});
    dom.set('detail-page',{'iframe':[{attrs:{src:'//hdfilmcehennemi.mobi/video/embed/test/'}}]});
    pages.set(iframe,{body:embedHtml});
    pages.set(stream,{body:playlist});
    const context = vm.createContext({
        module:{exports:{}}, URL, atob, TMDB_API_KEY:'placeholder',
        require(name) { assert.equal(name,'cheerio'); return cheerio; },
        async fetch(url,options={}) {
            requests.push({url,options});
            const page=pages.get(url);
            if (!page) return {ok:false,status:404,url};
            const status=page.status||200;
            return {ok:status===200,status,url:page.redirect||url,text:async()=>page.body,json:async()=>JSON.parse(page.body),browserMedia:page.browserMedia};
        }
    });
    vm.runInContext(source,context);
    return {run: (...args)=>context.module.exports.getStreams(...args),requests,pages,dom,search,detail,matchedPage,episode,id};
}

test('numeric movie ID resolves via user TMDB key and direct HLS master with native headers and subtitles',async()=>{
    const f=fixture(true); const [result]=await f.run('123','movie');
    assert.equal(result.url,stream);
    assert.equal(result.type,'m3u8');
    assert.equal(result.language,'Türkçe / Orijinal');
    assert.equal(result.headers.Referer,'https://hdfilmcehennemi.mobi/');
    assert.equal(result.headers.Origin,'https://hdfilmcehennemi.mobi');
    assert.equal(result.subtitles[0].url,'https://hdfilmcehennemi.mobi/caption.vtt');
    assert.equal(result.subtitles[0].language,'tr');
    assert.equal(f.requests.find(item=>item.url===f.search).options.headers['X-Requested-With'],'fetch');
    assert.ok(f.requests.every(item=>/^https:\/\/(api\.themoviedb\.org|www\.hdfilmcehennemi\.is|hdfilmcehennemi\.mobi|media\.example\.test)\//.test(item.url)));
});

test('series follows exact published season and episode link for the selected series',async()=>{
    const f=fixture(false); const [result]=await f.run('123','tv',2,1);
    assert.equal(result.url,stream);
    const requested=f.requests.map(item=>item.url);
    assert.ok(requested.includes(f.episode));
    assert.ok(!requested.some(url=>url.includes('other-series')||url.includes('bolum-10')||url.includes('sezon-1/')));
});

test('wrong title or content type is rejected before opening page',async()=>{
    const f=fixture(true); f.dom.get('matching-card')['h4.title']=[{text:'Unrelated Movie'}];
    assert.equal((await f.run('123','movie')).length,0);
    assert.ok(!f.requests.some(item=>item.url===f.detail));
});

test('Cloudflare block returns no source and never starts playback lookup',async()=>{
    const f=fixture(true); f.pages.set(f.detail,{status:403,body:'<title>Just a moment...</title>'});
    assert.equal((await f.run(f.id,'movie')).length,0);
    assert.ok(!f.requests.some(item=>item.url===iframe));
    assert.ok(!f.requests.some(item=>item.url.includes('themoviedb')));
});

test('redirect to unrelated content and non-playlist response are rejected',async()=>{
    const f=fixture(true); f.pages.get(f.detail).redirect=site+'/other-movie/';
    assert.equal((await f.run('123','movie')).length,0);
    f.pages.get(f.detail).redirect=f.detail; f.pages.set(stream,{body:'<html>expired</html>'});
    assert.equal((await f.run('123','movie')).length,0);
});

test('browser player metadata supplies actual HLS and tracks when static extraction is unavailable',async()=>{
    const f=fixture(true);
    f.pages.set(iframe,{body:'<html><body>Player</body></html>',browserMedia:[{url:stream,tracks:[{url:'/browser-caption.vtt',label:'Turkish'}]}]});
    const [result]=await f.run('123','movie');
    assert.equal(result.url,stream);
    assert.equal(result.subtitles[0].url,'https://hdfilmcehennemi.mobi/browser-caption.vtt');
    assert.equal(result.subtitles[0].language,'tr');
    assert.equal(f.requests.find(item=>item.url===iframe).options.headers.Referer,f.detail);
});

test('IMDb result with combined localized and original title matches numeric TMDB identity', async () => {
    const f = fixture(true);
    f.dom.get('matching-card')['h4.title'] = [{text: 'Localized Name - Example Movie'}];
    const results = await f.run('123', 'movie');
    assert.equal(results.length, 1);
    assert.equal(results[0].url, stream);
});

test('combined title does not override mismatched year or partial title', async () => {
    const f = fixture(true);
    f.dom.get('matching-card')['h4.title'] = [{text: 'Localized Name - Example Movie Returns'}];
    assert.equal((await f.run('123', 'movie')).length, 0);
    f.dom.get('matching-card')['h4.title'] = [{text: 'Localized Name - Example Movie'}];
    f.dom.get('matching-card')['.year'] = [{text: '2016'}];
    assert.equal((await f.run('123', 'movie')).length, 0);
    assert.ok(!f.requests.some(item => item.url === f.detail));
});
