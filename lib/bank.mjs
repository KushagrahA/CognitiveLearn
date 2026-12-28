export const names = ['Array indexing','Sorted order','Interval length','Midpoint','Choosing a half','Moving bounds','Termination','Search traces','Duplicate keys','Search complexity']
export const parents = [[],[],[0],[2],[1,3],[2,4],[5],[6],[7],[2,4]]
export const lessons = [
 'Indices start at zero. The third element of [2, 5, 8] sits at index 2. Count positions, then subtract one.',
 'In ascending order, every value is at least as large as its left neighbour. A single inversion can invalidate binary search.',
 'For inclusive endpoints, count both ends. Indices 3 through 7 cover 3, 4, 5, 6, 7. The length is high − low + 1.',
 'Use low + floor((high − low) / 2). With bounds 3 and 8, the lower midpoint is 5. It is an index, not an array value.',
 'Compare the target with the middle value. In an ascending array, a larger target can only be on the right. A smaller target can only be on the left.',
 'Move past the tested index. If the target is larger, set low to mid + 1. Otherwise, for a smaller target, high becomes mid − 1.',
 'With inclusive bounds, low = high still leaves one candidate. Stop unsuccessfully only once low exceeds high.',
 'Trace pairs of inclusive bounds. In [2, 4, 7, 9, 11], searching for 9 tests index 2, then 3. Record the index before each comparison.',
 'For a first occurrence, remember a match and search to its left. For [3, 5, 5, 8], the first 5 is at index 1.',
 'Each unsuccessful comparison removes at least half the candidates. Seven values reduce to three, then one, then zero. For 2^k − 1 values, at most k comparisons are needed.'
]
const roles=['diagnostic','diagnostic','diagnostic','diagnostic','probe','probe','practice','practice','transfer','transfer','delayed','delayed']
function make(c,v){
 const role=roles[v], n=5+v%5, b=2+v*2, low=1+v, high=low+n-1, mid=Math.floor((low+high)/2)
 const a=Array.from({length:n},(_,i)=>b+3*i), j=1+(v*3)%(n-2)
 const right=v%2===0, target=right?a.at(-1):a[0], m=Math.floor((n-1)/2)
 let prompt,answer,wrong,why,arr=[],weak=c
 switch(c){
 case 0: arr=a; prompt=v%2?'Which index contains '+a[j]+'?':'What is the value at index '+j+'?'
 answer=v%2?j:a[j];wrong=v%2?[j+1,j-1,a[j]]:[a[j-1],a[j+1],j];why='Index '+j+' is position '+(j+1)+' and holds '+a[j]+'.';break
 case 1: arr=a.slice(); if(v%3!==0)[arr[j],arr[j+1]]=[arr[j+1],arr[j]]
 prompt='At which index is a value first smaller than its left neighbour?';answer=v%3===0?'None':j+1; wrong=[j,0,v%3===0?j+1:'None'];why=answer==='None'?'All neighbouring pairs are in order.':arr[j+1]+' is smaller than '+arr[j]+'.';break
 case 2: prompt='How many candidate indices remain from '+low+' through '+high+', including both endpoints?';answer=n;wrong=[n-1,n+1,high+1];why=high+' − '+low+' + 1 = '+n+'.';weak=0;break
 case 3:prompt='The inclusive bounds are '+low+' and '+high+'. Which index is the lower midpoint?';answer=mid;wrong=[mid+1,mid-1,Math.floor((high-low)/2)];why=low+' + floor(('+high+' − '+low+') / 2) = '+mid+'.';weak=2;break
 case 4:arr=a;prompt='The middle value is '+a[m]+'. Where should you search next for '+target+'?';answer=right?'Right half':'Left half';wrong=[right?'Left half':'Right half','Stop searching','Both halves'];why=target+(right?' > ':' < ')+a[m]+', so keep the '+answer.toLowerCase()+'.';weak=1;break
 case 5:arr=a;prompt='Searching for '+target+', you just tested index '+m+'. What is the new '+(right?'low':'high')+' index?';answer=right?m+1:m-1;wrong=[m,right?m-1:m+1,n];why='Exclude index '+m+' and move '+(right?'right':'left')+' by one.';weak=2;break
 case 6:prompt='After a comparison, low = '+b+' and high = '+(b-v%2)+'. With inclusive bounds, what should happen?';answer=v%2?'Return missing':'Test index '+b;wrong=[v%2?'Test index '+b:'Return missing','Restart','Return a match'];why=v%2?'Low is greater than high. The interval is empty.':'Equal endpoints leave one untested position.';weak=5;break
 case 7:{arr=a;let l=0,h=n-1,seen=[];while(l<=h){let k=(l+h)>>1;seen.push(k);if(a[k]===target)break;if(a[k]<target)l=k+1;else h=k-1}
 prompt='Which indices are tested in order when searching for '+target+' with the lower midpoint?';answer=seen.join(' → ');wrong=[seen.slice(0,-1).join(' → '),seen.map(x=>x+1).join(' → '),seen.map(x=>a[x]).join(' → ')];why='The inclusive search visits indices '+answer+'.';weak=6;break}
 case 8:arr=a.slice();arr[j+1]=a[j];prompt='Return the first index of '+a[j]+' in this sorted array.';answer=j;wrong=[j+1,j-1,n];why='Keep searching left after a match. Index '+j+' is the earliest match.';weak=7;break
 case 9:{let k=v+3;prompt='For '+(2**k-1).toLocaleString('en-US')+' sorted values, what is the maximum number of midpoint tests for one standard binary search?';answer=k;wrong=[k-1,k+1,2**(k-1)];why='There are 2^'+k+' − 1 positions. Halving the remaining range takes at most '+k+' tests.';weak=4;break}
 }
 const options=[...new Set([answer,...wrong].map(String))]
 for(let i=0;options.length<4;i++)if(!options.includes(String(i)))options.push(String(i))
 let seed=586+c*151+v*37
 for(let i=3;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;let k=(seed>>>8)%(i+1);[options[i],options[k]]=[options[k],options[i]]}
 return {id:c+'-'+v,c,v,role,prompt,arr,options,correct:options.indexOf(String(answer)),why,weak,trap:options.indexOf(String(wrong[0]))}
}
export const bank=names.flatMap((_,c)=>roles.map((_,v)=>make(c,v)))
export const get=id=>bank.find(q=>q.id===id)
export const visible=({id,c,prompt,arr,options,role})=>({id,c,prompt,arr,options,role})

