/* Decoupe des emprises de batiments en rectangles alignes sur leur direction dominante (blocs d'environ 1 m).
   Compilation : gcc -O3 -shared -fPIC bati.c -o bati.so -lm */
#include <math.h>
#include <stdlib.h>
#include <string.h>
static int dedans(double x,double y,const double*P,const int*ro,int r0,int r1){int c=0;for(int r=r0;r<r1;r++){int a=ro[r],b=ro[r+1];for(int i=a,j=b-1;i<b;j=i++){double yi=P[2*i+1],yj=P[2*j+1];if((yi>y)!=(yj>y)&&x<(P[2*j]-P[2*i])*(y-yi)/(yj-yi)+P[2*i])c=!c;}}return c;}
static int plusgrand(const unsigned char*m,int w,int h,int*R){static int H[256],S[256];int best=0;memset(H,0,sizeof H);for(int j=0;j<h;j++){for(int i=0;i<w;i++)H[i]=m[j*w+i]?H[i]+1:0;int t=0;for(int i=0;i<=w;i++){int c=i<w?H[i]:0;while(t&&H[S[t-1]]>=c){int k=S[--t],g=t?S[t-1]+1:0,a=H[k]*(i-g);if(a>best){best=a;R[0]=g;R[1]=j-H[k]+1;R[2]=i-g;R[3]=H[k];}}S[t++]=i;}}return best;}
int decouper(int n,const int*po,const int*ro,const double*xy,double*out,int*gr,int*rn,unsigned char*rects,int maxr){
 int tot=0;double*Q=malloc(sizeof(double)*2*200000);unsigned char*m=malloc(65536);
 for(int b=0;b<n;b++){int r0=po[b],r1=po[b+1],v0=ro[r0],v1=ro[r0+1],ve=ro[r1];double sc=0,ss=0;
  for(int i=v0;i+1<v1;i++){double dx=xy[2*i+2]-xy[2*i],dy=xy[2*i+3]-xy[2*i+1],L=hypot(dx,dy),t=atan2(dy,dx);sc+=L*cos(4*t);ss+=L*sin(4*t);}
  double th=atan2(ss,sc)/4,c=cos(th),s=sin(th),x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;
  for(int i=v0;i<ve;i++){double x=xy[2*i]*c+xy[2*i+1]*s,y=-xy[2*i]*s+xy[2*i+1]*c;Q[2*(i-v0)]=x;Q[2*(i-v0)+1]=y;if(i<v1){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}}
  double W=x1-x0,D=y1-y0,M=W>D?W:D,cs=M<=34?1.0:M<=70?1.5:M<=130?2.0:M<=300?3.0:M/110;int nx=(int)lround(W/cs),ny=(int)lround(D/cs);if(nx<1)nx=1;if(ny<1)ny=1;if(nx>240)nx=240;if(ny>240)ny=240;
  int N=0;for(int j=0;j<ny;j++)for(int i=0;i<nx;i++){double X=x0+(i+.5)*W/nx,Y=y0+(j+.5)*D/ny;int k=0;{int cc=0;for(int r=r0;r<r1;r++){int a=ro[r]-v0,e=ro[r+1]-v0;for(int p=a,q=e-1;p<e;q=p++){double yi=Q[2*p+1],yj=Q[2*q+1];if((yi>Y)!=(yj>Y)&&X<(Q[2*q]-Q[2*p])*(Y-yi)/(yj-yi)+Q[2*p])cc=!cc;}}k=cc;}m[j*nx+i]=k;N+=k;}
  if(!N){memset(m,1,nx*ny);N=nx*ny;}
  double mx=(x0+x1)/2,my=(y0+y1)/2;out[6*b]=mx*c-my*s;out[6*b+1]=mx*s+my*c;out[6*b+2]=th;out[6*b+3]=W;out[6*b+4]=D;out[6*b+5]=(double)N/(nx*ny);gr[2*b]=nx;gr[2*b+1]=ny;
  int lim=N<400?8:N<2500?14:26;if(lim>maxr)lim=maxr;int reste=N,k=0;
  while(k<lim&&reste>0){int R[4],a=plusgrand(m,nx,ny,R);if(!a||(k&&(a<2||reste<=N*0.02)))break;for(int j=0;j<R[3];j++)memset(m+(R[1]+j)*nx+R[0],0,R[2]);reste-=a;for(int q=0;q<4;q++)rects[4*tot+q]=R[q];tot++;k++;}
  rn[b]=k;}
 free(Q);free(m);return tot;}
