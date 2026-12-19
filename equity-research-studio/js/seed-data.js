/* ============================================================================
   EQUITYCRAFT STUDIO — Default Settings, Glossary & Jayabaya Seed Issue
   Pre-seeded with authentic Equity Research & Technical Projections examples
   so every builder (Docs, Graph & Table Builder, News Desk, Technicals)
   works immediately on first launch.
   ============================================================================ */

window.EquityApp = window.EquityApp || {};

(function (App) {
  App.createDefaultSettings = function () {
    return {
      theme: 'light',
      researchGroup: 'Jayabaya Research Group',
      brandTitle: 'EquityCraft',
      crestText: 'JR',
      logoDataUrl: '',
      disclaimer: 'Created for educational purposes and Not Financial Advice',
      ai: {
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        apiKey: ''
      }
    };
  };

  App.createSeedGlossary = function () {
    return [
      {
        id: 'gl_1',
        category: 'Technicals',
        term: 'Bullish',
        definition: 'Price is expected to trade higher in the specific timeframe.'
      },
      {
        id: 'gl_2',
        category: 'Technicals',
        term: 'Bearish',
        definition: 'Price is expected to trade lower in the specific timeframe.'
      },
      {
        id: 'gl_3',
        category: 'Technicals',
        term: 'Support',
        definition: 'A floor where buying pressure stops price from falling.'
      },
      {
        id: 'gl_4',
        category: 'Technicals',
        term: 'Resistance',
        definition: 'A ceiling where selling pressure stops price from rising.'
      },
      {
        id: 'gl_5',
        category: 'The Fed',
        term: 'Hawkish',
        definition: 'Policy view by The Fed to hike/increase interest rates.'
      },
      {
        id: 'gl_6',
        category: 'The Fed',
        term: 'Dovish',
        definition: 'Policy view by The Fed to cut/decrease interest rates.'
      },
      {
        id: 'gl_7',
        category: 'The Fed',
        term: 'Soft Landing',
        definition: 'A slow and steady drop of prices without triggering a severe recession.'
      },
      {
        id: 'gl_8',
        category: 'Growth & Activity',
        term: 'GDP (Gross Domestic Product) Growth',
        definition: 'Total economic output compared to the prior timeframe. Healthy developed countries average annualized 2% GDP Growth.'
      },
      {
        id: 'gl_9',
        category: 'Growth & Activity',
        term: 'Manufacturing PMI (Purchasing Managers\' Index)',
        definition: 'Survey of manufacturing-sector businesses performance on a 100-point scale (above 50 indicates expansion).'
      },
      {
        id: 'gl_10',
        category: 'Growth & Activity',
        term: 'Services PMI (Purchasing Managers\' Index)',
        definition: 'Survey of service-sector businesses performance on a 100-point scale.'
      },
      {
        id: 'gl_11',
        category: 'Growth & Activity',
        term: 'Retail Sales',
        definition: 'Total consumer spending at stores and online in a designated timeframe.'
      },
      {
        id: 'gl_12',
        category: 'Growth & Activity',
        term: 'Consumer Confidence',
        definition: 'Survey of household optimism towards their finances and the economy.'
      },
      {
        id: 'gl_13',
        category: 'Prices',
        term: 'CPI (Consumer Price Index)',
        definition: 'Change in prices for a typical basket of consumer goods and services.'
      },
      {
        id: 'gl_14',
        category: 'Prices',
        term: 'PPI (Producer Price Index)',
        definition: 'Change in prices businesses pay for materials and wholesale goods.'
      },
      {
        id: 'gl_15',
        category: 'Prices',
        term: 'PCE (Personal Consumption Expenditures)',
        definition: 'Inflation measure covering broader spending. Acts as the Federal Reserve\'s primary gauge for rate hikes or cuts.'
      },
      {
        id: 'gl_16',
        category: 'Treasury Yields',
        term: '2yr vs 20yr Yield',
        definition: 'Comparison of short- and long-term government bond interest rates. When short-term yields exceed long-term yields (inversion), it has historically signaled recession risk.'
      },
      {
        id: 'gl_17',
        category: 'Labor Market',
        term: 'Non-Farm Payrolls',
        definition: 'Total jobs added or lost in a month, excluding agriculture jobs.'
      },
      {
        id: 'gl_18',
        category: 'Labor Market',
        term: 'Unemployment Rate',
        definition: 'Share of the labor force actively seeking work without a job.'
      },
      {
        id: 'gl_19',
        category: 'Labor Market',
        term: 'ADP Employment Change',
        definition: 'Private early estimate of monthly job growth.'
      },
      {
        id: 'gl_20',
        category: 'Labor Market',
        term: 'JOLTS Job Openings',
        definition: 'Total number of unfilled private and public job vacancies.'
      },
      {
        id: 'gl_21',
        category: 'Labor Market',
        term: 'Weekly Jobless Claims',
        definition: 'Weekly count of new unemployment benefit filings.'
      }
    ];
  };

  App.createBlankIssue = function (opts) {
    const title = (opts && opts.title) || 'Monthly Equity Research';
    const period = (opts && opts.period) || new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const group = (App.state && App.state.settings && App.state.settings.researchGroup) || 'Jayabaya Research Group';
    return {
      id: App.uid('issue'),
      title,
      period,
      createdAt: new Date().toISOString(),
      reportCover: {
        kicker: 'Equity Research',
        title,
        subtitle: group,
        bgImage: '',
        accentColor: '#1f335c'
      },
      technicalsCover: {
        kicker: period,
        title: 'Technical Projections',
        disclaimer: 'Created for educational purposes and Not Financial Advice',
        bgColor: '#171717'
      },
      reportGoogleDocUrl: '',
      technicalsGoogleDocUrl: '',
      reportSections: [
        {
          id: App.uid('rsec'),
          title: 'General News',
          pageHint: 1,
          htmlContent: '<h1>General News</h1><p>Use the <strong>News Desk &amp; Summary</strong> builder to paste articles, generate summaries, and push them here with one click.</p>'
        },
        {
          id: App.uid('rsec'),
          title: 'US Macroeconomics Data',
          pageHint: 3,
          htmlContent: '<h1>US Macroeconomics Data</h1><p>Insert your macro data table and charts from the <strong>Graph &amp; Table Builder</strong> using the toolbar above.</p>'
        },
        {
          id: App.uid('rsec'),
          title: 'Inflation (PPI / PCE / CPI)',
          pageHint: 5,
          htmlContent: '<h1>PPI / PCE / CPI</h1><p>Add inflation commentary and Actual vs. Forecast combo charts here.</p>'
        },
        {
          id: App.uid('rsec'),
          title: 'Labour Market',
          pageHint: 7,
          htmlContent: '<h1>Labour Market</h1><p>Analyze ADP Employment Change, Unemployment Rate, and JOLTS Job Openings here.</p>'
        },
        {
          id: App.uid('rsec'),
          title: 'The Fed',
          pageHint: 9,
          htmlContent: '<h1>The Fed</h1><p>Add Federal Reserve dot plot, implied rate path, and forward curve analysis here.</p>'
        }
      ],
      technicalsAssets: [
        {
          id: App.uid('tasset'),
          name: 'S&P 500',
          ticker: 'SPX',
          timeframe: '1D',
          bias: 'Bullish',
          support: '',
          resistance: '',
          target: '',
          figureNumber: 'Figure 3.1',
          figureCaption: 'S&P 500 Projections',
          chartImage: '',
          annotations: [],
          secondaryCharts: [],
          overviewHtml: '<p>Summarize the recent market structure, consolidation range, and macro catalyst for this asset.</p>',
          baseCaseHtml: '<p>Describe the primary Base Case price path, volume profile confirmation, and target level.</p>',
          altCase1Html: '<p>Describe the Alternative Case invalidation trigger and downside/upside level.</p>',
          altCase2Html: ''
        }
      ],
      charts: [],
      newsItems: []
    };
  };

  App.createInitialState = function () {
    const issueId = 'issue_sep_2026';

    const seedCharts = [
      {
        id: 'ch_macro_table',
        title: 'US Macroeconomics Data',
        figureNumber: 'Table 2.1',
        caption: 'US Macroeconomics Data Summary',
        type: 'table',
        palette: 'jayabaya',
        theme: 'light',
        ySuffix: '',
        showValues: false,
        calloutIndex: -1,
        calloutLabel: '',
        headers: ['Indicator', 'Actual', 'Forecast', 'Date'],
        rows: [
          { isGroup: true, cells: ['Economic growth', 'Actual', 'Forecast', 'Date'] },
          { isGroup: false, cells: ['GDP Growth QoQ', '1.50%', '1.50%', '26-Aug'] },
          { isGroup: false, cells: ['Manufacturing PMIS', '54.6', '55.2', '1-Sep'] },
          { isGroup: false, cells: ['Services PMIS', '55.4', '54.1', '3-Sep'] },
          { isGroup: false, cells: ['Retail Sales MoM', '-0.60%', '0.10%', '8/14/2026*'] },
          { isGroup: false, cells: ['Consumer Confidence', '89.4', '90.3', '25-Aug'] },
          { isGroup: true, cells: ['Inflation', 'Actual', 'Forecast', 'Date'] },
          { isGroup: false, cells: ['CPI YoY', '3.40%', '3.40%', '11-Sep'] },
          { isGroup: false, cells: ['PPI YoY', '5.40%', '5.30%', '9-Sep'] },
          { isGroup: false, cells: ['PCE YoY', '3.30%', '3.30%', '25-Aug'] },
          { isGroup: false, cells: ['2 Yr Yield', '4.66%', '', '15-Sep'] },
          { isGroup: false, cells: ['10 Yr Yield', '4.99%', '', '15-Sep'] },
          { isGroup: false, cells: ['20 Yr Yield', '5.38%', '', '15-Sep'] },
          { isGroup: true, cells: ['Jobs market', 'Actual', 'Forecast', 'Date'] },
          { isGroup: false, cells: ['Non-Farm Payroll', '162k', '55k', '4-Sep'] },
          { isGroup: false, cells: ['Unemployment Rate %', '4.10%', '4.10%', '4-Sep'] },
          { isGroup: false, cells: ['Weekly Jobless Claims', '206k', '205k', '10-Sep'] },
          { isGroup: false, cells: ['ADP Employment Change', '38k', '47k', '2-Sep'] },
          { isGroup: false, cells: ['JOLTS Job Openings', '7.27M', '7.33M', '2-Sep'] }
        ]
      },
      {
        id: 'ch_gdp_bar',
        title: 'US GDP Growth 2021-2026 (% Growth)',
        figureNumber: 'Figure 2.1',
        caption: 'Figure 2.1: US GDP Growth 2021-2026 (% Growth)',
        type: 'bar',
        palette: 'institutional',
        theme: 'light',
        ySuffix: '%',
        showValues: true,
        calloutIndex: -1,
        calloutLabel: '',
        headers: ['Quarter', 'GDP Growth %'],
        rows: [
          { isGroup: false, cells: ["3M'21", '5.7'] },
          { isGroup: false, cells: ["6M'21", '7.0'] },
          { isGroup: false, cells: ["9M'21", '3.3'] },
          { isGroup: false, cells: ["12M'21", '7.0'] },
          { isGroup: false, cells: ["3M'22", '-1.0'] },
          { isGroup: false, cells: ["6M'22", '0.6'] },
          { isGroup: false, cells: ["9M'22", '2.9'] },
          { isGroup: false, cells: ["12M'22", '2.8'] },
          { isGroup: false, cells: ["3M'23", '2.9'] },
          { isGroup: false, cells: ["6M'23", '2.5'] },
          { isGroup: false, cells: ["9M'23", '4.7'] },
          { isGroup: false, cells: ["12M'23", '3.4'] },
          { isGroup: false, cells: ["3M'24", '0.8'] },
          { isGroup: false, cells: ["6M'24", '3.6'] },
          { isGroup: false, cells: ["9M'24", '3.3'] },
          { isGroup: false, cells: ["12M'24", '1.9'] },
          { isGroup: false, cells: ["3M'25", '-0.6'] },
          { isGroup: false, cells: ["6M'25", '3.8'] },
          { isGroup: false, cells: ["9M'25", '4.4'] },
          { isGroup: false, cells: ["12M'25", '0.5'] },
          { isGroup: false, cells: ["3M'26", '2.1'] },
          { isGroup: false, cells: ["6M'26", '1.5'] }
        ]
      },
      {
        id: 'ch_yields_line',
        title: 'US 2 Yr vs 20 Yr Bond Yield (% Yield)',
        figureNumber: 'Figure 2.2',
        caption: 'Figure 2.2: US 2 YR vs 20 YR Bond Yield (% Yield)',
        type: 'line',
        palette: 'jayabaya',
        theme: 'light',
        ySuffix: '%',
        showValues: false,
        calloutIndex: -1,
        calloutLabel: '',
        headers: ['Date', 'US 2Y', 'US 20Y'],
        rows: [
          { isGroup: false, cells: ['Sep 25', '3.56', '4.63'] },
          { isGroup: false, cells: ['Nov 25', '3.62', '4.71'] },
          { isGroup: false, cells: ['Jan 26', '3.54', '4.79'] },
          { isGroup: false, cells: ['Feb 26', '3.45', '4.68'] },
          { isGroup: false, cells: ['Mar 26', '3.92', '4.95'] },
          { isGroup: false, cells: ['May 26', '4.08', '5.12'] },
          { isGroup: false, cells: ['Jul 26', '4.24', '5.18'] },
          { isGroup: false, cells: ['Aug 26', '4.32', '5.26'] },
          { isGroup: false, cells: ['Sep 26', '4.66', '5.38'] }
        ]
      },
      {
        id: 'ch_ppi_combo',
        title: 'US PPI vs Forecast (% YoY)',
        figureNumber: 'Figure 2.4',
        caption: 'Figure 2.4: US PPI vs Forecast (%)',
        type: 'combo',
        palette: 'jayabaya',
        theme: 'light',
        ySuffix: '%',
        showValues: false,
        calloutIndex: 2,
        calloutLabel: 'No Release',
        headers: ['Month', 'PPI', 'Forecast'],
        rows: [
          { isGroup: false, cells: ['Aug', '2.60', '3.30'] },
          { isGroup: false, cells: ['Sep', '2.70', '2.70'] },
          { isGroup: false, cells: ['Oct', '', ''] },
          { isGroup: false, cells: ['Nov', '3.00', '2.75'] },
          { isGroup: false, cells: ['Dec', '3.00', '2.70'] },
          { isGroup: false, cells: ['Jan', '2.90', '2.65'] },
          { isGroup: false, cells: ['Feb', '3.40', '2.90'] },
          { isGroup: false, cells: ['Mar', '4.00', '4.60'] },
          { isGroup: false, cells: ['Apr', '6.00', '4.90'] },
          { isGroup: false, cells: ['May', '6.50', '6.40'] },
          { isGroup: false, cells: ['Jun', '5.50', '6.20'] },
          { isGroup: false, cells: ['Jul', '4.65', '4.95'] },
          { isGroup: false, cells: ['Aug', '5.40', '5.30'] }
        ]
      },
      {
        id: 'ch_sector_pie',
        title: 'Model Portfolio Sector Allocation (%)',
        figureNumber: 'Figure 2.5',
        caption: 'Figure 2.5: Defensive & Hard-Asset Sector Tilt (%)',
        type: 'donut',
        palette: 'institutional',
        theme: 'light',
        ySuffix: '%',
        showValues: true,
        calloutIndex: -1,
        calloutLabel: '',
        headers: ['Asset Class', 'Weight %'],
        rows: [
          { isGroup: false, cells: ['US Treasuries (TLT / Short)', '32'] },
          { isGroup: false, cells: ['Gold & Commodities', '26'] },
          { isGroup: false, cells: ['US Equities (Quality Tech)', '22'] },
          { isGroup: false, cells: ['Cash / Money Market', '14'] },
          { isGroup: false, cells: ['Digital Assets (BTC)', '6'] }
        ]
      }
    ];

    const seedNews = [
      {
        id: 'news_1',
        headline: 'Fed Raises Rates to Curb Inflation, Drawing Rebuke From Trump',
        category: 'The Fed',
        sourcesLabel: 'Bloomberg',
        date: 'Sep 2026',
        showTerminalCard: true,
        imageDataUrl: '',
        rawSources: [
          {
            id: 'src_1a',
            sourceName: 'Bloomberg',
            url: '',
            rawText:
              'The Federal Reserve raised interest rates by a quarter percentage point and signaled an additional hike later this year to contain sticky inflation. Market-implied odds ahead of the meeting had reached over 95% for a 25 bp hike. Chairman Kevin Warsh said the action demonstrates the central bank is serious about delivering on its price stability objective and removing a dose of policy accommodation. The rate increase directly defied President Donald Trump, who wrote on social media that US interest rates should be lowered to 1% or below, meaning any pivot toward rate cuts will likely have to wait at least two meetings.'
          }
        ],
        bullets: [
          'The Federal Reserve raised interest rates by a quarter percentage point and plans an additional hike later this year to contain inflation.',
          'Chairman Kevin Warsh said the action shows the Fed is serious about delivering on the price stability objective and removing accommodation.',
          'The rate increase defied President Donald Trump, who called on social media for US interest rates to be 1% or lower.'
        ],
        summaryHtml:
          '<p>The Federal Reserve has raised interest rates by a quarter percentage point and plans an additional hike later this year to control inflation. The move was widely anticipated with final market odds priced at over +95% for a hike.</p><p>Chairman Kevin Warsh signaled that the central bank is serious about controlling inflation and removing fiscal doubts. The rate increase directly defied President Donald Trump, who had previously called on social media for U.S. interest rates to be lowered to 1% or below. As a result, lower interest rates will have to wait for the upcoming two meetings. (Bloomberg)</p>'
      },
      {
        id: 'news_2',
        headline: 'Bessent Deploys Debt Buybacks in Sign of Concern Over Yield Rise',
        category: 'Macro & Bonds',
        sourcesLabel: 'Bloomberg',
        date: 'Sep 2026',
        showTerminalCard: true,
        imageDataUrl: '',
        rawSources: [
          {
            id: 'src_2a',
            sourceName: 'Bloomberg',
            url: '',
            rawText:
              'US Treasury Secretary Scott Bessent launched a fresh effort to rein in long-term borrowing costs from multi-year highs, sending Treasury yields and the US dollar lower. The Treasury Department announced it is at least doubling the size of its liquidity support buyback operations for securities spanning the 10-year to 30-year sectors. The policy immediately pushed the greenback to a three-month low and pulled 30-year bond yields down, though its lasting impact on long-term borrowing costs remains to be seen.'
          }
        ],
        bullets: [
          'US Treasury Secretary Scott Bessent launched a fresh effort to rein in long-term borrowing costs from multi-year highs, sending Treasury yields and the dollar down.',
          'The Treasury Department is at least doubling liquidity support buyback operations for 10-year to 30-year securities.',
          'The plan drove the US dollar to a three-month low and pushed 30-year bond yields lower.'
        ],
        summaryHtml:
          '<p>U.S. Treasury Secretary Scott Bessent has launched a new effort to rein in long-term borrowing costs from multi-year highs, sending Treasury yields and the U.S. dollar down.</p><p>To bolster the measure, the Treasury Department is at least doubling the size of its liquidity support buyback operations for securities spanning the 10-year to 30-year sectors. The policy immediately drove the greenback to a three-month low and pushed 30-year bond yields lower, though its long-term impact on borrowing costs remains to be seen. (Bloomberg)</p>'
      },
      {
        id: 'news_3',
        headline: 'Stocks Fall as AI Slowdown Worries Hit Chipmakers: Markets Wrap',
        category: 'Equities & AI',
        sourcesLabel: 'Bloomberg',
        date: 'Sep 2026',
        showTerminalCard: true,
        imageDataUrl: '',
        rawSources: [
          {
            id: 'src_3a',
            sourceName: 'Bloomberg',
            url: '',
            rawText:
              'A selloff in chipmakers dragged down broader equity markets after leaders of artificial intelligence giants proposed slowing the technology development, with elevated oil prices also weighing on sentiment. Anthropic CEO Dario Amodei proposed slowing development of the most advanced AI systems to prevent catastrophic risks. In tandem, Microsoft AI researchers released guiding tenets limiting frontier model deployment under the motto "People matter more than AI". President Donald Trump responded in a call with NVIDIA CEO Jensen Huang stating the US will not let the AI trade slow down amid tech competition with China.'
          }
        ],
        bullets: [
          'A selloff in chipmakers dragged down broader equities after AI leaders proposed slowing frontier development.',
          'Anthropic CEO Dario Amodei and Microsoft AI researchers signaled voluntary limits on frontier model scaling.',
          'President Donald Trump reassured NVIDIA CEO Jensen Huang that the US will not allow its AI lead over China to slow down.'
        ],
        summaryHtml:
          '<p>A selloff in chipmakers dragged down broader equity markets after leaders of artificial intelligence giants proposed slowing the technology\'s development.</p><p>Anthropic PBC Chief Executive Officer Dario Amodei proposed slowing the development of the most advanced systems to prevent AI from slipping beyond human control, while Microsoft AI researchers released guiding tenets underpinned by the motto "People matter more than AI". President Donald Trump responded in a call with NVIDIA CEO Jensen Huang, emphasizing that the US will not let the AI trade slow down amid strategic competition with China. (Bloomberg)</p>'
      }
    ];

    const seedAssets = [
      {
        id: 'ta_spx',
        name: 'S&P 500',
        ticker: 'SPX',
        timeframe: '1D',
        bias: 'Bullish',
        support: 'USD $7,600 / $7,800',
        resistance: 'USD $7,800 / $8,000',
        target: 'USD $8,000+ (Blow-off-top)',
        figureNumber: 'Figure 3.1',
        figureCaption: 'S&P 500 Projections',
        chartImage: '',
        annotations: [],
        secondaryCharts: [],
        overviewHtml:
          '<p>After stocks consolidated in a range for 4 months, its value increased rapidly following the Q2 earnings call. Technology sectors are accumulating record returns despite high operations and borrowing costs. However, as rate hike odds began increasing, stocks started a correction wave and are actively looking for a local bottom.</p>',
        baseCaseHtml:
          '<p>Indexes have finished finding a local bottom. After ranging for a few days, volume profile identifies a price level above <strong>USD $7,800</strong> to break soon. If the S&amp;P 500 succeeds in reaching and maintaining USD $7,800, it becomes future price support and SPX may surpass <strong>USD $8,000</strong> just before the Q3 earnings call.</p>',
        altCase1Html:
          '<p>The US labor market is deteriorating with most non-tech industries underperforming expectations. If the S&amp;P 500 fails to reach and maintain <strong>USD $7,800</strong>, it marks a failed break of critical resistance and opens a ~20% correction from all-time highs.</p>',
        altCase2Html: ''
      },
      {
        id: 'ta_dxy',
        name: 'US Dollar Index',
        ticker: 'DXY',
        timeframe: '1D',
        bias: 'Neutral',
        support: '97.50',
        resistance: '101.50 / 102.00',
        target: 'Rebound to Q1 2027, then QE drop',
        figureNumber: 'Figure 3.2',
        figureCaption: 'DXY Projections',
        chartImage: '',
        annotations: [],
        secondaryCharts: [],
        overviewHtml:
          '<p>Worsening US labour and fiscal markets may eventually force The Fed to push for <strong>rate cuts</strong> to ensure a soft landing, pushing non-yielding assets like the dollar index lower and sideways into Q1 2027 before major Quantitative Easing (QE) introduces deeper dollar-debasing pressure.</p>',
        baseCaseHtml:
          '<p>The US Dollar Index has finished its short-term bottoming process and is due for a safe-haven bounce into Q1 2027 as stocks near a blow-off-top. Once DXY tops and ranges sideways, it is expected to drop sharply once major QE begins.</p>',
        altCase1Html:
          '<p>The US Dollar Index has yet to finish its short-term bottoming process and may sweep one lower local low before executing the same relief bounce trajectory.</p>',
        altCase2Html: ''
      },
      {
        id: 'ta_tlt',
        name: 'iShares 20+ Year Treasury Bond ETF',
        ticker: 'TLT',
        timeframe: '1D',
        bias: 'Bullish',
        support: 'USD $79.50 / $80.50',
        resistance: 'USD $86.00',
        target: 'USD $120 (Oct 2027)',
        figureNumber: 'Figure 3.3',
        figureCaption: 'TLT Projections',
        chartImage: '',
        annotations: [],
        secondaryCharts: [],
        overviewHtml:
          '<p>The recent surge in borrowings has lifted US bond yields sharply, creating unsustainable funding costs for the AI buildout. <strong>Rate cuts typically decrease bond yields as long-duration bond prices rise</strong>; TLT currently yields 4.62%.</p>',
        baseCaseHtml:
          '<p>TLT swept USD $80.50 lows with institutional volume support at USD $79.50. Expect short-term sideways range around USD $79–81, consolidation at USD $81–86, and a breakout surge toward <strong>USD $120 around October 2027</strong> once the $86 barrier breaks.</p>',
        altCase1Html:
          '<p>If TLT holds above USD $80.50 without sweeping $79.50 and The Fed deploys aggressive bond buyback programs alongside cuts, TLT could accelerate toward <strong>USD $180 by October 2027</strong>.</p>',
        altCase2Html: ''
      },
      {
        id: 'ta_xau',
        name: 'Gold',
        ticker: 'XAU',
        timeframe: '1D',
        bias: 'Bullish',
        support: 'USD $4,200 - $4,300/oz',
        resistance: 'USD $4,700/oz',
        target: 'USD $20,000/oz (4Y secular)',
        figureNumber: 'Figure 3.4',
        figureCaption: 'Gold Projections',
        chartImage: '',
        annotations: [],
        secondaryCharts: [],
        overviewHtml:
          '<p>Rising sovereign debts and fiscal dominance pressures are driving <strong>central banks and financial institutions to accumulate gold</strong> as a hedge against fiat debasement. M2 money supply grows ~7%/yr while physical gold supply grows ~1.5%/yr.</p>',
        baseCaseHtml:
          '<p>After topping near USD $4,700/oz, gold completed its pullback near USD $4,200–4,300/oz. Institutional buy orders favor a brief range before a sharp breakout past USD $4,700/oz within 11 weeks.</p>',
        altCase1Html:
          '<p>Gold extends sideways consolidation near USD $4,200/oz before resuming its breakout above USD $4,700/oz toward long-term secular targets.</p>',
        altCase2Html: ''
      },
      {
        id: 'ta_btc',
        name: 'Bitcoin',
        ticker: 'BTC',
        timeframe: '1D',
        bias: 'Bearish',
        support: 'USD $75,000 / $55,000',
        resistance: 'USD $83,000',
        target: 'USD $55,000 - $45,000 (Base)',
        figureNumber: 'Figure 3.7',
        figureCaption: 'Bitcoin Projections',
        chartImage: '',
        annotations: [],
        secondaryCharts: [],
        overviewHtml:
          '<p>Recent Treasury buybacks lifted BTC into the USD $75,000–82,000 consolidation band. A decisive 2-day close above <strong>USD $83,000</strong> flips momentum bullish; a 2-day close below <strong>USD $75,000</strong> confirms continuation to the downside.</p>',
        baseCaseHtml:
          '<p>USD $83,000 remains major resistance. Volume structure points to a breakdown toward USD $71,000, a retest of $75,000 as resistance, and continuation to <strong>USD $55,000</strong> (with <strong>USD $45,000</strong> identified as a major technical downside level by January 2027).</p>',
        altCase1Html:
          '<p>BTC finds a local bottom near USD $75,000, breaks and holds above USD $83,000, and kicks off an early euphoric bull leg.</p>',
        altCase2Html:
          '<p>Market makers finish building short positions; BTC dips to USD $71,000, retests $73,000–75,000, and executes a rapid capitulation sell-off into December 2026 before resuming the multi-year cycle.</p>'
      }
    ];

    return {
      version: 1,
      settings: App.createDefaultSettings(),
      activeIssueId: issueId,
      glossary: App.createSeedGlossary(),
      issues: [
        {
          id: issueId,
          title: 'Rate Hike Surprise',
          period: 'September 2026',
          createdAt: '2026-09-18T10:00:00.000Z',
          reportCover: {
            kicker: 'Equity Research',
            title: 'Rate Hike Surprise',
            subtitle: 'Jayabaya Research Group',
            bgImage: '',
            accentColor: '#1f335c'
          },
          technicalsCover: {
            kicker: 'September 2026',
            title: 'Technical Projections',
            disclaimer: 'Created for educational purposes and Not Financial Advice',
            bgColor: '#171717'
          },
          reportGoogleDocUrl: '',
          technicalsGoogleDocUrl: '',
          reportSections: [
            {
              id: 'rsec_news',
              title: 'General News',
              pageHint: 1,
              htmlContent:
                '<h1>General News</h1><p>Click <strong>"Sync News Desk →"</strong> in the right panel (or push individual stories from <strong>News Desk &amp; Summary</strong>) to populate all Bloomberg-style summary cards and your edited news prose automatically.</p><p>U.S. President Donald Trump has threatened to impose severe tariffs or completely halt trade with the European Union if Brussels\' move to bring Canada in as an associate member is deemed harmful to American interests. The rhetoric risks escalating an already simmering trade conflict between the U.S. and Canada. (Bloomberg)</p>'
            },
            {
              id: 'rsec_macro',
              title: 'US Macroeconomics Data',
              pageHint: 4,
              htmlContent:
                '<h1>US Macroeconomics Data</h1><p>The macro backdrop of the current economic conditions of the US implies <strong>heavy fiscal and monetary challenges</strong>. GDP (Gross Domestic Product) remains slow at 1.50% QoQ and below the 2% benchmark, signifying sluggish growth in the economy.</p><p>Use the <strong>Assets Panel</strong> on the right to insert <em>Table 2.1 (US Macroeconomics Data)</em>, <em>Figure 2.1 (US GDP Growth)</em>, and <em>Figure 2.2 (US 2Y vs 20Y Bond Yield)</em> straight into your Built-In Doc at your cursor!</p><p>2-year bond yields (4.66%) and 20-year bond yields (5.38%) remain elevated as markets price sticky inflation and hawkish Federal Reserve guidance.</p>'
            },
            {
              id: 'rsec_inflation',
              title: 'PPI / PCE / CPI',
              pageHint: 7,
              htmlContent:
                '<h1>PPI / PCE / CPI</h1><p>Three key inflation indicators show elevated levels, <strong>forming an uptrend from February to June 2026</strong>. Upstream producer costs are running hot with PPI peaking near 6.5% (Figure 2.4) while CPI and PCE remain near 3.3%–3.4%.</p><p>This spread suggests <strong>producers are absorbing more cost pressure rather than immediately passing it to consumers</strong>. However, elevated PPI historically feeds through into consumer inflation within 1–3 months.</p>'
            },
            {
              id: 'rsec_labor',
              title: 'Labour Market',
              pageHint: 9,
              htmlContent:
                '<h1>Labour Market</h1><p>The three key US labor market indicators share a coherent story: <strong>the labor market ran extremely hot in 2021–2022 and has been steadily cooling ever since</strong>. Private payroll additions (ADP at 38k vs 47k forecast) sit consistently below consensus, JOLTS openings have drifted lower to 7.27M, and the unemployment rate remains in a gradual uptrend at 4.10%.</p>'
            },
            {
              id: 'rsec_fed',
              title: 'The Fed',
              pageHint: 11,
              htmlContent:
                '<h1>The Fed</h1><p>The September 16 dot plot shifted materially higher than June. The median projection for end-2026 and end-2027 sits near 4.1%, versus roughly 3.6% in June, and the longer-run dot has also moved up.</p><p>Market pricing is even more hawkish than the Fed\'s own dots, with the implied overnight rate path rising toward 4.6% before edging lower. However, with unemployment deteriorating, further hikes risk pressuring rate-sensitive sectors such as real estate.</p>'
            }
          ],
          technicalsAssets: seedAssets,
          charts: seedCharts,
          newsItems: seedNews
        }
      ]
    };
  };
})(window.EquityApp);
