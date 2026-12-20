// Supabase project credentials বসান। anon key frontend-এ ব্যবহার করা যায়; service_role key কখনো নয়।
const SUPABASE_URL = "https://clhlrguiopwghxrmwztp.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_hhZgcrcRI1Bp5weG4zO4ew_d0Y2Q1_K";
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = id => document.getElementById(id);
let currentUser = null, myMember = null, allMembers = [];

const money = n => "৳" + Number(n || 0).toLocaleString("bn-BD");
const msg = (id, text) => $(id).textContent = text;
function showApp(show){ $("auth").classList.toggle("hidden",show); $("app").classList.toggle("hidden",!show); $("logout").classList.toggle("hidden",!show); }

$("login").onclick = async () => {
  msg("authMsg","লগইন হচ্ছে...");
  const {error} = await sb.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});
  msg("authMsg", error ? error.message : "লগইন সফল।");
  if(!error) await loadApp();
};
$("logout").onclick = async()=>{await sb.auth.signOut(); showApp(false);};
$("refresh").onclick = loadApp;

async function loadApp(){
  const {data:{user}} = await sb.auth.getUser();
  if(!user){showApp(false);return;}

  currentUser=user;

  const {data:member,error} = await sb.from("members")
    .select("*")
    .eq("user_id",user.id)
    .maybeSingle();

  if(error){
    alert("সদস্যের তথ্য পাওয়া যায়নি: "+error.message);
    return;
  }

  if(!member){
    alert("আপনার অ্যাকাউন্ট এখনো কোনো সদস্যের সঙ্গে যুক্ত নয়।");
    return;
  }

  myMember=member;
  showApp(true);

  $("who").textContent=member.full_name;
  $("role").textContent=member.role==="admin"?"অ্যাডমিন":"সদস্য";

  const isAdmin=member.role==="admin";

  $("adminPanel").classList.toggle("hidden",!isAdmin);
  $("adminMembers").classList.toggle("hidden",!isAdmin);

  $("listTitle").textContent="সকল সদস্যের জমার হিসাব";

  const {data:members,error:membersError} = await sb
    .from("members")
    .select("*")
    .order("full_name");

  if(membersError){
    alert("সদস্যদের তালিকা পাওয়া যায়নি: "+membersError.message);
    return;
  }

  allMembers=members||[];

  $("memberCount").textContent=
    allMembers.length.toLocaleString("bn-BD");

  if(isAdmin){
    renderMembers();
    populatePaymentMembers();
  }

  await loadPayments();
}
  await loadPayments();
}
async function loadPayments(){
  const {data:payments,error}=await sb
    .from("payments")
    .select("id,member_id,amount,period,paid_at,note")
    .order("paid_at",{ascending:false});

  if(error){
    alert(error.message);
    return;
  }

  const visible=payments||[];
  const total=visible.reduce((s,p)=>s+Number(p.amount),0);

  $("totalPaid").textContent=money(total);
  $("totalDue").textContent=money(
    await calculateDue(allMembers,visible)
  );

  $("payments").innerHTML=visible.map(p=>{
    const m=allMembers.find(x=>x.id===p.member_id);
    return `<tr>
      <td>${escapeHtml(m?.full_name||"অজানা সদস্য")}</td>
      <td>${new Date(p.paid_at).toLocaleDateString("bn-BD")}</td>
      <td>${escapeHtml(p.period)}</td>
      <td>${money(p.amount)}</td>
      <td><button class="receipt" data-receipt="${p.id}">রসিদ</button></td>
    </tr>`;
  }).join("") || '<tr><td colspan="5">এখনো কোনো জমার তথ্য নেই।</td></tr>';

  document.querySelectorAll("[data-receipt]").forEach(b=>{
    b.onclick=()=>printReceipt(visible.find(p=>p.id===b.dataset.receipt));
  });

  $("memberSummary").innerHTML=`
    নাম: <b>${escapeHtml(myMember.full_name)}</b><br>
    মাসিক নির্ধারিত জমা: <b>${money(myMember.monthly_amount)}</b><br>
    সকল সদস্যের মোট জমা: <b>${money(total)}</b><br>
    মোট লেনদেন: <b>${visible.length.toLocaleString("bn-BD")}</b>`;
}
async function calculateDue(members,payments){
  // শুরু হওয়ার মাস/তারিখ নির্ধারণ না করা পর্যন্ত বকেয়া নির্ভুলভাবে গণনা করা যায় না।
  // এখানে কেবল সদস্যের নির্ধারিত মাসিক হার দেখানো হবে; বকেয়া আপাতত ০।
  return 0;
}
function renderMembers(){
  $("membersList").innerHTML=allMembers.map(m=>`<div class="memberRow"><b>${escapeHtml(m.full_name)}</b> · ${money(m.monthly_amount)} / মাস <span class="muted">(${m.role})</span></div>`).join("");
}
function populatePaymentMembers(){
  $("paymentMember").innerHTML=allMembers.map(m=>`<option value="${m.id}">${escapeHtml(m.full_name)} — ${money(m.monthly_amount)}</option>`).join("");
}
$("addMember").onclick=async()=>{
  msg("adminMsg","সংরক্ষণ হচ্ছে...");
  const row={user_id:$("newUserId").value.trim(),full_name:$("newName").value.trim(),phone:$("newPhone").value.trim(),monthly_amount:Number($("newMonthly").value),role:"member"};
  if(!row.user_id||!row.full_name||!Number.isFinite(row.monthly_amount)||row.monthly_amount<0){msg("adminMsg","সব তথ্য সঠিকভাবে দিন।");return;}
  const {error}=await sb.from("members").insert(row);
  msg("adminMsg",error?error.message:"সদস্য যোগ হয়েছে।");
  if(!error) await loadApp();
};
$("savePayment").onclick=async()=>{
  const member=allMembers.find(m=>m.id===$("paymentMember").value);
const amount=Number($("paymentAmount").value);
const period=$("paymentMonth").value;
const paymentDate=$("paymentDate").value;

if(!member||!period||!paymentDate||!Number.isFinite(amount)||amount<=0){
  msg("adminMsg","সদস্য, জমার মাস, প্রকৃত জমার তারিখ ও সঠিক টাকার পরিমাণ দিন।");
  return;
}
  const {data,error}=await sb.from("payments").insert({member_id:member.id,amount,period,paid_at:paymentDate+"T12:00:00",note:$("paymentNote").value.trim(),created_by:currentUser.id}).select().single();
  if(error){msg("adminMsg",error.message);return;}
  msg("adminMsg","জমা সংরক্ষিত হয়েছে। রসিদ তৈরি হচ্ছে...");
  printReceipt({...data,member_name:member.full_name});
  $("paymentAmount").value="";$("paymentNote").value="";$("paymentDate").value="";
  await loadPayments();
};
function printReceipt(p){
  const m=allMembers.find(x=>x.id===p.member_id);
  const name=p.member_name||m?.full_name||myMember.full_name;
  const w=window.open("","_blank","width=600,height=700");
  if(!w){alert("রসিদ খুলতে পপ-আপ অনুমতি দিন।");return;}
  w.document.write(`<html lang="bn"><meta charset="utf-8"><title>জমার রসিদ</title><style>body{font-family:system-ui,'Noto Sans Bengali',sans-serif;padding:30px;color:#17212b}.box{border:2px solid #145343;padding:24px;border-radius:12px}h2{text-align:center;color:#145343}p{font-size:17px}.muted{color:#667}</style><div class="box"><h2>স্বপ্ন পূরণ সঞ্চয় সমিতি</h2><p style="text-align:center">টাকা জমার রসিদ</p><hr><p>সদস্যের নাম: <b>${escapeHtml(name)}</b></p><p>জমার মাস: <b>${escapeHtml(p.period)}</b></p><p>জমার পরিমাণ: <b>${money(p.amount)}</b></p><p>তারিখ: <b>${new Date(p.paid_at||Date.now()).toLocaleString("bn-BD")}</b></p><p>রসিদ নম্বর: <b>${escapeHtml(p.id)}</b></p><p>নোট: ${escapeHtml(p.note||"—")}</p><br><p class="muted">সংরক্ষণের জন্য প্রিন্ট করুন অথবা PDF হিসেবে সেভ করুন।</p><p style="text-align:right;margin-top:50px">কর্তৃপক্ষের স্বাক্ষর</p></div><script>window.print()<\/script></html>`);
  w.document.close();
}
function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
(async()=>{if(SUPABASE_URL.startsWith("http")){const {data:{session}}=await sb.auth.getSession();if(session)await loadApp();}})();
