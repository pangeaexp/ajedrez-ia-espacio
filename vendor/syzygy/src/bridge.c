#include "tbprobe.h"
#include <stdio.h>
#include <string.h>
#include <ctype.h>

int syzygy_init(void) { return tb_init("/tables") && TB_LARGEST == 4; }

/* The caller validates full FEN and <=4 men. Keep parsing bounded here too. */
const char *syzygy_probe(const char *fen) {
  static char output[4096];
  uint64_t white=0, black=0, types[6]={0};
  const char *kinds="kqrbnp", *p=fen;
  int rank=7, file=0, count=0, whiteKings=0, blackKings=0;
  while (*p && *p!=' ') {
    char c=*p++;
    if (c=='/') { if(file!=8 || --rank<0) return "null"; file=0; continue; }
    if(c>='1' && c<='8') { file+=c-'0'; if(file>8) return "null"; continue; }
    const char *kind=strchr(kinds,tolower((unsigned char)c));
    if(!kind || file>=8 || ++count>4) return "null";
    uint64_t bit=UINT64_C(1)<<(rank*8+file++);
    types[kind-kinds]|=bit;
    if(isupper((unsigned char)c)) white|=bit; else black|=bit;
    whiteKings+=c=='K'; blackKings+=c=='k';
  }
  if(rank!=0 || file!=8 || whiteKings!=1 || blackKings!=1) return "null";
  char turn,castle[8],ep[8]; unsigned half,full;
  if(sscanf(p," %c %7s %7s %u %u",&turn,castle,ep,&half,&full)!=5 ||
     (turn!='w' && turn!='b') || strcmp(castle,"-") || half>=100) return "null";
  unsigned eps=0;
  if(strcmp(ep,"-")) {
    if(strlen(ep)!=2 || ep[0]<'a' || ep[0]>'h' || (ep[1]!='3' && ep[1]!='6')) return "null";
    eps=(ep[1]-'1')*8+ep[0]-'a';
  }
  unsigned moves[TB_MAX_MOVES];
  for(unsigned i=0;i<TB_MAX_MOVES;i++) moves[i]=TB_RESULT_FAILED;
  unsigned raw=tb_probe_wdl(white,black,types[0],types[1],types[2],types[3],types[4],types[5],0,0,eps,turn=='w');
  unsigned root=tb_probe_root(white,black,types[0],types[1],types[2],types[3],types[4],types[5],half,0,eps,turn=='w',moves);
  if(raw==TB_RESULT_FAILED || root==TB_RESULT_FAILED) return "null";
  int used=snprintf(output,sizeof(output),"{\"wdl\":%d,\"root\":%u,\"moves\":[",(int)raw-2,root);
  for(unsigned i=0;i<TB_MAX_MOVES && moves[i]!=TB_RESULT_FAILED;i++)
    used+=snprintf(output+used,sizeof(output)-used,"%s%u",i?",":"",moves[i]);
  snprintf(output+used,sizeof(output)-used,"]}");
  return output;
}
