const messages={
  verify:['Confirme seu e-mail no MileRadar','Confirme seu endereço para acessar a beta. O link vence em 24 horas.'],
  recover:['Redefina sua senha no MileRadar','Use o link para definir uma nova senha. Ele vence em 30 minutos. Se você não solicitou a alteração, ignore esta mensagem.']
};

export function resendMailer({ apiKey, from, fetcher=fetch }) {
  if(!apiKey || !from) return null;
  return async ({to,type,link})=>{
    const [subject,intro]=messages[type];
    const response=await fetcher('https://api.resend.com/emails',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
      headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},
      body:JSON.stringify({from,to:[to],subject,text:intro+'\n\n'+link})
    });
    await response.body?.cancel();
    if(!response.ok) throw new Error('Provedor de e-mail retornou '+response.status);
  };
}
